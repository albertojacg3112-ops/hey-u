// ============================================================
// DIRECTOS DE HEY U! — transmisión real por WebRTC (P2P estrella)
// El anfitrión comparte cámara y micrófono; los espectadores
// reciben el video en tiempo real. La señalización (ofertas,
// respuestas e ICE) viaja por Firestore. Debajo del video se
// muestra el banner de producto estilo TikTok Shop con carrito
// azul, imagen, precio y botón de compra.
// Escala recomendada hasta ~30 espectadores simultáneos (P2P);
// para más, configura TURN en firebase-config.ts o un SFU.
// ============================================================
"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { MImg } from "./media-view";
import { Avatar } from "./ui";
import { gradCss, money, fmtClock } from "./data";
import type { CatalogProduct, LiveState } from "./types";
import { subscribeProducts, subscribeLive, joinLiveAudience, bumpViewers, setFeaturedProduct, PLATFORM_UID } from "./cloud";
import { RTC_ICE_SERVERS, MAX_LIVE_VIEWERS } from "./firebase-config";
import { buyProduct } from "./shop";

type Signaling = { type: RTCSdpType; sdp: string };
type RTCSdpType = "offer" | "answer";

interface ViewerDoc {
  uid: string;
  offer?: Signaling | null;
  answer?: Signaling | null;
  hostIce?: RTCIceCandidateInit[];
  viewerIce?: RTCIceCandidateInit[];
  joinedAt?: number;
}

// ============ Overlay de directo (anfitrión o espectador) ============
export function LiveOverlay({ channelId, onClose }: { channelId: string; onClose: () => void }) {
  const { s, authUid } = useStore();
  const [live, setLive] = useState<LiveState | null>(null);
  const isHost = !!live && live.hostUid === authUid;

  useEffect(() => {
    return subscribeLive(channelId, (l) => {
      setLive(l);
      if (!l?.active) onClose();
    });
  }, [channelId, onClose]);

  if (!live) {
    return (
      <div className="fixed inset-0 z-[80] bg-black grid place-items-center">
        <div className="text-center">
          <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-white/80 animate-spin mx-auto" />
          <p className="text-sm text-white/70 mt-4">Conectando con el directo…</p>
        </div>
      </div>
    );
  }

  return isHost
    ? <LiveBroadcaster channelId={channelId} live={live} onClose={onClose} />
    : <LiveViewer channelId={channelId} live={live} onClose={onClose} />;
}

// ============ Banner de producto (estilo TikTok Shop) ============
export function LiveProductBanner({ channelId, featuredProductId, canBuy }: { channelId: string; featuredProductId?: string; canBuy: boolean }) {
  const { s, toast } = useStore();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => subscribeProducts(channelId, setProducts), [channelId]);

  const featured = products.find((p) => p.id === featuredProductId) ?? null;
  const promoted = products.filter((p) => p.promoteInLive && p.active);

  const buy = async (p: CatalogProduct) => {
    if (!canBuy) { toast("Únete al canal para comprar"); return; }
    if (p.stock === 0) { toast("Producto agotado"); return; }
    setBusyId(p.id);
    try {
      await buyProduct(channelId, p);
      toast("Pedido creado: revisa tus mensajes para pagar");
    } catch (e: any) {
      toast(e?.message?.includes("Storage") || e?.message?.includes("conexión")
        ? "No se pudo crear el pedido; revisa tu conexión" : "No se pudo crear el pedido");
    }
    setBusyId(null);
  };

  if (!featured) return null;
  return (
    <div className="w-full flex flex-col gap-1.5">
      {/* Banner pequeño: carrito azul + imagen + precio + link de compra */}
      <a href="#comprar" onClick={(e) => { e.preventDefault(); void buy(featured); }}
        className="flex items-center gap-2.5 bg-black/55 backdrop-blur rounded-2xl px-2.5 py-2 border border-white/10 active:scale-[.98] transition">
        <span className="w-9 h-9 rounded-xl grid place-items-center text-white shrink-0" style={{ background: "#2563eb" }} aria-hidden="true">
          <Icon name="cart" size={18} />
        </span>
        {featured.image && (
          <MImg src={featured.image} alt={featured.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-semibold text-white truncate">{featured.title}</p>
          <p className="text-[12px] font-bold" style={{ color: "#60a5fa" }}>{money(featured.price)} <span className="text-[10px] text-white/60">MXN · Envío por Hey U!</span></p>
        </div>
        <span className="text-[11px] font-bold text-white px-3 py-1.5 rounded-full shrink-0" style={{ background: "#2563eb" }}>
          {busyId === featured.id ? "…" : "Comprar"}
        </span>
      </a>
      {/* Chips para cambiar de producto destacado (anfitrión) */}
      {promoted.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {promoted.map((p) => (
            <button key={p.id} onClick={() => void setFeaturedProduct(channelId, p.id)}
              className={`shrink-0 flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-1 border text-[11px] font-semibold transition ${p.id === featured.id ? "text-white bg-white/15 border-white/30" : "text-white/70 bg-black/40 border-white/10"}`}>
              {p.image
                ? <MImg src={p.image} alt="" className="w-5 h-5 rounded-full object-cover" />
                : <span className="w-5 h-5 rounded-full grid place-items-center" style={{ background: "#2563eb" }}><Icon name="cart" size={11} /></span>}
              {money(p.price)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ Anfitrión: transmite cámara + micrófono ============
function LiveBroadcaster({ channelId, live, onClose }: { channelId: string; live: LiveState; onClose: () => void }) {
  const { s, toast } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcs = useRef<Map<string, RTCPeerConnection>>(new Map());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sec, setSec] = useState(0);
  const [connCount, setConnCount] = useState(0);
  const [products, setProducts] = useState<CatalogProduct[]>([]);

  const stopAll = useCallback(async (finalStop: boolean) => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    setConnCount(0);
    if (finalStop) {
      await import("./cloud").then((m) => m.stopLiveCloud(channelId));
      onClose();
    }
  }, [channelId, onClose]);

  // Cámara y micrófono
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => {}); }
        toast("Directo iniciado. Ya estás en vivo");
      } catch {
        toast("No se pudo acceder a cámara y micrófono");
        onClose();
      }
    })();
    return () => { cancelled = true; void stopAll(false); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cronómetro del directo
  useEffect(() => {
    const t0 = live.startedAt || Date.now();
    const iv = window.setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => window.clearInterval(iv);
  }, [live.startedAt]);

  // Productos promovidos: el primero pasa a ser el destacado
  useEffect(() => subscribeProducts(channelId, setProducts), [channelId]);
  useEffect(() => {
    const promoted = products.filter((p) => p.promoteInLive && p.active);
    if (promoted.length > 0 && !live.featuredProductId) void setFeaturedProduct(channelId, promoted[0].id);
  }, [products, live.featuredProductId, channelId]);

  // Señalización: acepta espectadores, crea conexiones P2P
  useEffect(() => {
    const f = (async () => {
      const cloud = await import("./cloud");
      return cloud;
    })();
    let unsub: (() => void) | null = null;
    let dead = false;
    (async () => {
      const cloud = await f;
      if (dead) return;
      unsub = cloud.watchLiveViewers(channelId, {
        getStream: () => streamRef.current,
        getPC: (uid) => pcs.current.get(uid),
        setPC: (uid, pc) => pcs.current.set(uid, pc),
        delPC: (uid) => { pcs.current.get(uid)?.close(); pcs.current.delete(uid); setConnCount(pcs.current.size); },
        onCount: () => setConnCount(pcs.current.size),
        maxViewers: MAX_LIVE_VIEWERS,
      });
    })();
    return () => { dead = true; unsub?.(); };
  }, [channelId]);

  const toggleMic = () => {
    const on = !micOn;
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = on));
    setMicOn(on);
  };
  const toggleCam = () => {
    const on = !camOn;
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = on));
    setCamOn(on);
  };

  const endLive = () => { void stopAll(true); };

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col">
      <video ref={videoRef} autoPlay muted playsInline className="flex-1 w-full object-cover" />
      {/* Encabezado del directo */}
      <div className="absolute top-0 left-0 right-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 bg-gradient-to-b from-black/70 to-transparent">
        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
        </span>
        <span className="text-[12px] font-semibold text-white tabular-nums">{fmtClock(sec)}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="eye" size={14} /> {live.viewers ?? connCount}</span>
        <div className="flex-1" />
        <button onClick={endLive} className="text-[12px] font-bold px-3.5 py-2 rounded-full bg-white text-black">Terminar</button>
      </div>
      {/* Controles + banner de producto */}
      <div className="absolute bottom-0 left-0 right-0 px-3 pb-[max(env(safe-area-inset-bottom),14px)] space-y-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-8">
        {connCount > MAX_LIVE_VIEWERS - 5 && (
          <p className="text-[11px] text-amber-300 bg-black/60 rounded-xl px-3 py-2">
            Estás cerca del límite de {MAX_LIVE_VIEWERS} espectadores P2P. Para escalar, agrega un servidor TURN o un SFU (ver CONFIGURACION.md).
          </p>
        )}
        <LiveProductBanner channelId={channelId} featuredProductId={live.featuredProductId} canBuy={false} />
        <div className="flex items-center gap-2">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={34} />
          <p className="text-white text-sm font-semibold flex-1 truncate">{s.me.name} · {channelId.slice(0, 6)}…</p>
          <button onClick={toggleMic} className={`w-11 h-11 rounded-full grid place-items-center ${micOn ? "bg-white/15 text-white" : "bg-red-500 text-white"}`} aria-label="Micrófono">
            <Icon name={micOn ? "mic" : "micOff"} size={19} />
          </button>
          <button onClick={toggleCam} className={`w-11 h-11 rounded-full grid place-items-center ${camOn ? "bg-white/15 text-white" : "bg-red-500 text-white"}`} aria-label="Cámara">
            <Icon name={camOn ? "video" : "videoOff"} size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ============ Espectador: recibe el directo ============
function LiveViewer({ channelId, live, onClose }: { channelId: string; live: LiveState; onClose: () => void }) {
  const { s, authUid } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const [conn, setConn] = useState<"connecting" | "live" | "lost">("connecting");
  const [startedSec] = useState(Math.floor((Date.now() - (live.startedAt || Date.now())) / 1000));

  // Presencia en la audiencia y contador de espectadores
  useEffect(() => {
    if (!authUid) return;
    const aud = joinLiveAudience(channelId, authUid);
    void bumpViewers(channelId, +1);
    const iv = window.setInterval(() => void aud.beat(), 10_000);
    return () => {
      window.clearInterval(iv);
      void aud.leave();
      void bumpViewers(channelId, -1);
    };
  }, [channelId, authUid]);

  // Conexión WebRTC como espectador
  useEffect(() => {
    if (!authUid) return;
    let dead = false;
    let unsubViewer: (() => void) | null = null;
    (async () => {
      const cloud = await import("./cloud");
      if (dead) return;
      await cloud.prepareViewerDoc(channelId, authUid, live.hostUid);
      pcRef.current = cloud.newViewerPC({
        iceServers: RTC_ICE_SERVERS,
        onTrack: (stream) => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
          setConn("live");
        },
        onState: (st) => {
          if (st === "failed" || st === "disconnected") setConn("lost");
          if (st === "connected") setConn("live");
        },
      });
      unsubViewer = cloud.watchViewerDoc(channelId, authUid, pcRef.current);
    })();
    return () => {
      dead = true;
      unsubViewer?.();
      pcRef.current?.close();
      pcRef.current = null;
    };
  }, [channelId, authUid]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col">
      <video ref={videoRef} autoPlay playsInline className="flex-1 w-full object-cover" />
      {conn !== "live" && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="text-center">
            {conn === "connecting" ? (
              <>
                <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-white/80 animate-spin mx-auto" />
                <p className="text-sm text-white/70 mt-4">Conectando al directo…</p>
              </>
            ) : (
              <p className="text-sm text-white/70 px-8">Conexión perdida. Revisa tu internet y vuelve a entrar al directo.</p>
            )}
          </div>
        </div>
      )}
      <div className="absolute top-0 left-0 right-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 bg-gradient-to-b from-black/70 to-transparent">
        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
        </span>
        <span className="text-[12px] font-semibold text-white tabular-nums">{fmtClock(startedSec)}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="eye" size={14} /> {live.viewers}</span>
        <p className="text-white/90 text-[12px] font-medium truncate flex-1 ml-1">{live.hostName}</p>
        <button onClick={onClose} className="text-[12px] font-bold px-3.5 py-2 rounded-full bg-white text-black">Cerrar</button>
      </div>
      <div className="absolute bottom-0 left-0 right-0 px-3 pb-[max(env(safe-area-inset-bottom),14px)] bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-8">
        <LiveProductBanner channelId={channelId} featuredProductId={live.featuredProductId} canBuy />
        <div className="mt-3 flex items-center gap-2">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={30} />
          <p className="text-white/70 text-[12px]">Estás viendo el directo de {live.hostName}. Envía tu pedido con el carrito azul.</p>
        </div>
      </div>
    </div>
  );
}

// ============ Botón para abrir directo (usado en el canal) ============
export function LiveBadge({ channelId, onOpen }: { channelId: string; onOpen: () => void }) {
  const [live, setLive] = useState<LiveState | null>(null);
  useEffect(() => subscribeLive(channelId, setLive), [channelId]);
  if (!live?.active) return null;
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 mb-2 active:scale-[.99] transition">
      <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
      </span>
      <span className="text-sm font-semibold text-white truncate flex-1 text-left">{live.hostName} está transmitiendo</span>
      <span className="text-[11px] text-white/70 flex items-center gap-1 shrink-0"><Icon name="eye" size={13} /> {live.viewers}</span>
      <Icon name="right" size={15} className="text-white/70 shrink-0" />
    </button>
  );
}
