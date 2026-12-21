// ============================================================
// DIRECTOS DE HEY U! — transmisión real por WebRTC (P2P estrella)
// con la pantalla vertical inmersiva y la identidad propia de Hey U!
//
//  • El anfitrión comparte cámara y micrófono; los espectadores
//    reciben el video en tiempo real (señalización por Firestore).
//  • Tap-to-like: tocar la pantalla manda corazones flotantes y
//    suma likes al directo (todos los espectadores los ven).
//  • Comentarios en vivo que todos ven en tiempo real.
//  • Seguir al creador y nivel de FAN según cuánto le regalas.
//  • Ventanitas: el anfitrión SUBE a un seguidor y su cámara
//    aparece como ventana pequeña para todos.
//  • Regalos con animaciones espectaculares (motor de gift-animations)
//    y reparto 50/50 creador / plataforma.
//  • Escala recomendada hasta ~30 espectadores simultáneos (P2P).
// ============================================================
"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { MImg } from "./media-view";
import { Avatar } from "./ui";
import { fmtClock, money } from "./data";
import type { CatalogProduct, LiveState } from "./types";
import {
  subscribeProducts, subscribeLive, joinLiveAudience, bumpViewers, setFeaturedProduct,
  claimMyGifts, subscribePendingGifts,
  subscribeLiveComments, sendLiveComment, bumpLiveLikes,
  subscribeGuestSlots, inviteGuest, acceptGuestInvite, rejectGuestInvite, removeGuest,
  writeGuestOffer, watchGuestSlotForHost, watchGuestSlotForGuest,
  subscribeIsFollowing, followUserCloud, unfollowUserCloud, subscribeFollowersCount,
  subscribeFanLevel, fanLevelOf, FAN_NAMES,
  subscribeLiveAudience, getUser, renegotiateViewer,
  type GuestSlot, type LiveComment, type Signaling, type SdpKind,
} from "./cloud";
import { GiftBar } from "./gifts";
import { LiveGiftOverlay, TapHeart } from "./gift-animations";
import { RTC_ICE_SERVERS, MAX_LIVE_VIEWERS } from "./firebase-config";
import { buyProduct } from "./shop";

// ============ Overlay de directo (anfitrión o espectador) ============
export function LiveOverlay({ channelId, onClose }: { channelId: string; onClose: () => void }) {
  const { authUid } = useStore();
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

// ============ Banner de producto en directo ============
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

// ============ Comentarios del directo (todos los ven) ============
function CommentFeed({ channelId, myUid, myFanLvl }: { channelId: string; myUid: string | null; myFanLvl: number }) {
  const [list, setList] = useState<LiveComment[]>([]);
  const boxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => subscribeLiveComments(channelId, setList), [channelId]);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [list]);

  if (list.length === 0) return null;
  return (
    <div ref={boxRef} className="max-h-[140px] overflow-y-auto no-scrollbar flex flex-col justify-end gap-1 w-[min(78%,430px)]">
      {list.map((c) => (
        <div key={c.id} className="flex items-start gap-1.5 text-[12px] leading-snug">
          <span className="font-bold shrink-0" style={{ color: "#fbbf24" }}>{c.name}</span>
          {c.uid === myUid && myFanLvl > 0 && (
            <span className="shrink-0 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full text-white mt-[1px]" style={{ background: "linear-gradient(90deg,#f59e0b,#ec4899)" }}>
              {FAN_NAMES[myFanLvl]}
            </span>
          )}
          <span className="text-white/95 break-words min-w-0">{c.text}</span>
        </div>
      ))}
    </div>
  );
}

function CommentComposer({ channelId, myUid, myName, inputRef }: {
  channelId: string; myUid: string | null; myName: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const { authUid } = useStore();
  const [text, setText] = useState("");
  const uid = myUid ?? authUid;
  const send = async () => {
    if (!uid) return;
    const t = text;
    setText("");
    await sendLiveComment(channelId, uid, myName, t).catch(() => {});
  };
  if (!uid) {
    return <p className="text-[11px] text-white/70">Entra con tu cuenta para comentar y regalar.</p>;
  }
  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
        placeholder="Di algo bonito…"
        maxLength={160}
        className="flex-1 min-w-0 bg-black/45 backdrop-blur border border-white/15 rounded-full px-4 py-2.5 text-[13px] text-white placeholder:text-white/45 outline-none focus:border-white/40"
      />
      <button onClick={() => void send()} aria-label="Enviar comentario"
        className={`w-10 h-10 rounded-full grid place-items-center shrink-0 text-white transition ${text.trim() ? "grad" : "bg-white/10"}`}>
        <Icon name="send" size={17} />
      </button>
    </div>
  );
}

// ============ Seguir al creador ============
function FollowButton({ hostUid, hostName, compact }: { hostUid: string; hostName?: string; compact?: boolean }) {
  const { s, authUid, toast } = useStore();
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState<number | null>(null);
  const me = authUid;

  useEffect(() => {
    return subscribeIsFollowing(hostUid, me, setFollowing);
  }, [hostUid, me]);
  useEffect(() => {
    if (compact) return () => {};
    return subscribeFollowersCount(hostUid, setFollowers);
  }, [hostUid, compact]);

  if (!me || me === hostUid) return null;
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => {
          if (following) { void unfollowUserCloud(hostUid, me); toast(`Ya no sigues a ${hostName || "este creador"}`); }
          else { void followUserCloud(hostUid, me); toast(`¡Ahora sigues a ${hostName || "este creador"}!`); }
        }}
        className={`text-[12px] font-extrabold px-3.5 py-1.5 rounded-full transition active:scale-95 ${following
          ? "bg-white/15 text-white border border-white/30"
          : "grad text-white shadow-lg"}`}
        aria-label={following ? "Dejar de seguir" : "Seguir creador"}>
        {following ? "Siguiendo ✓" : "+ Seguir"}
      </button>
      {followers !== null && (
        <span className="text-[11px] text-white/75">{followers} seguidor{followers === 1 ? "" : "es"}</span>
      )}
    </div>
  );
}

// ============ Ventanitas: panel del anfitrión ============
function VentanitasPanel({ channelId, hostUid, slots, onClose, toast }: {
  channelId: string; hostUid: string; slots: GuestSlot[];
  onClose: () => void; toast: (m: string) => void;
}) {
  const [audience, setAudience] = useState<string[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => subscribeLiveAudience(channelId, setAudience), [channelId]);

  // Nombres de la audiencia (los docs de presencia solo traen el uid)
  useEffect(() => {
    let dead = false;
    (async () => {
      for (const uid of audience) {
        if (names[uid]) continue;
        const p = await getUser(uid).catch(() => null);
        if (!dead && p) setNames((n) => ({ ...n, [uid]: p.name || "Usuario" }));
      }
    })();
    return () => { dead = true; };
  }, [audience]); // eslint-disable-line react-hooks/exhaustive-deps

  const invited = new Set(slots.map((s) => s.guestUid));
  const candidates = audience.filter((u) => u !== hostUid && !invited.has(u));

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 grid place-items-end sm:place-items-center" onClick={onClose}>
      <div className="w-full sm:max-w-[420px] bg-[var(--bg)] rounded-t-3xl sm:rounded-3xl border border-line max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line sticky top-0 bg-[var(--bg)]">
          <span className="w-9 h-9 rounded-2xl grad grid place-items-center text-white"><Icon name="users" size={18} /></span>
          <div className="flex-1">
            <p className="font-bold text-sm">Ventanitas</p>
            <p className="text-[11px] text-dim">Sube a un seguidor: su cámara aparece en tu directo</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="x" size={18} /></button>
        </div>

        <div className="p-4 space-y-2">
          {slots.map((s) => (
            <div key={s.id} className="rounded-2xl border border-line bg-surface px-3 py-2.5 flex items-center gap-2">
              <span className="w-8 h-8 rounded-full grad grid place-items-center text-white text-xs font-bold shrink-0">
                {(s.guestName || "?").slice(0, 1).toUpperCase()}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{s.guestName || "Invitado"}</p>
                <p className="text-[11px] text-dim">{s.status === "accepted" ? "En la ventanita" : "Esperando respuesta…"}</p>
              </div>
              <button onClick={async () => { try { await removeGuest(channelId, s.guestUid); toast("Invitado quitado"); } catch { toast("No se pudo quitar"); } }}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-rose-500/15 text-rose-400 shrink-0">Quitar</button>
            </div>
          ))}

          <p className="text-[11px] text-dim pt-2">Espectadores que pueden subir ({candidates.length})</p>
          {candidates.map((uid) => (
            <div key={uid} className="rounded-2xl border border-line bg-surface px-3 py-2.5 flex items-center gap-2">
              <span className="w-8 h-8 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: "#7c3aed" }}>
                {(names[uid] || "?").slice(0, 1).toUpperCase()}
              </span>
              <p className="text-sm font-semibold flex-1 truncate">{names[uid] || "…"} {uid === hostUid && "(tú)"}</p>
              <button onClick={async () => {
                try { await inviteGuest(channelId, uid, names[uid] || "Invitado", hostUid); toast("Invitación enviada"); }
                catch { toast("No se pudo invitar"); }
              }}
                className="text-xs font-bold px-3 py-1.5 rounded-full grad text-white shrink-0">Subir</button>
            </div>
          ))}
          {candidates.length === 0 && (
            <p className="text-[12px] text-dim text-center py-2">Cuando alguien esté viendo tu directo, aparecerá aquí.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============ Anfitrión: transmite cámara + micrófono ============
function LiveBroadcaster({ channelId, live, onClose }: { channelId: string; live: LiveState; onClose: () => void }) {
  const { s, toast } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const guestVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcs = useRef<Map<string, RTCPeerConnection>>(new Map());
  const guestPcRef = useRef<RTCPeerConnection | null>(null);
  const guestUnsubRef = useRef<(() => void) | null>(null);
  const guestStreamRef = useRef<MediaStream | null>(null);
  const forwardedIdsRef = useRef<Set<string>>(new Set());
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sec, setSec] = useState(0);
  const [connCount, setConnCount] = useState(0);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [slots, setSlots] = useState<GuestSlot[]>([]);
  const [guestStream, setGuestStream] = useState<MediaStream | null>(null);
  const [guestName, setGuestName] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [pendingCoins, setPendingCoins] = useState(0);
  const { authUid } = useStore();

  // Regalos que llegan en directo: se reclaman solos y avisan al creador
  useEffect(() => {
    if (!authUid) return;
    let coins = 0;
    const unsub = subscribePendingGifts(authUid, (n, c) => {
      if (c > coins && c > 0) toast(`🎁 Recibiste ${c - coins} Gold Coins de regalo`);
      coins = c;
      setPendingCoins(c);
      if (c > 0) void claimMyGifts(authUid);
    });
    return () => { unsub(); };
  }, [authUid]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopAll = useCallback(async (finalStop: boolean) => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    pcs.current.forEach((pc) => pc.close());
    pcs.current.clear();
    setConnCount(0);
    guestPcRef.current?.close();
    guestPcRef.current = null;
    guestUnsubRef.current?.();
    guestUnsubRef.current = null;
    guestStreamRef.current?.getTracks().forEach((t) => t.stop());
    guestStreamRef.current = null;
    forwardedIdsRef.current.clear();
    if (finalStop) {
      // Limpia ventanitas al terminar el directo
      for (const s of slots) void removeGuest(channelId, s.guestUid).catch(() => {});
      await import("./cloud").then((m) => m.stopLiveCloud(channelId));
      onClose();
    }
  }, [channelId, onClose, slots]);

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
        await import("./cloud").then((m) => m.stopLiveCloud(channelId)).catch(() => {});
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
        getExtraTracks: () => Array.from(guestStreamRef.current?.getTracks() ?? []),
        getPC: (uid) => pcs.current.get(uid),
        setPC: (uid, pc) => pcs.current.set(uid, pc),
        delPC: (uid) => { pcs.current.get(uid)?.close(); pcs.current.delete(uid); setConnCount(pcs.current.size); },
        onCount: () => setConnCount(pcs.current.size),
        maxViewers: MAX_LIVE_VIEWERS,
      });
    })();
    return () => { dead = true; unsub?.(); };
  }, [channelId]);

  // VENTANITAS: observa slots; cuando el invitado acepta y manda su oferta,
  // lo conecta y reenvía su cámara/voz a todos los espectadores
  const activeGuest = slots.find((s) => s.status === "accepted") || null;
  useEffect(() => {
    let dead = false;
    let unsub: (() => void) | null = null;
    (async () => {
      const cloud = await import("./cloud");
      if (dead) return;
      unsub = cloud.subscribeGuestSlots(channelId, setSlots);
    })();
    return () => { dead = true; unsub?.(); };
  }, [channelId]);

  useEffect(() => {
    let dead = false;
    let forwardIv: number | null = null;

    if (!activeGuest) {
      // Se quitó al invitado: cierra su conexión y deja de reenviarlo
      if (guestPcRef.current || guestUnsubRef.current) {
        guestPcRef.current?.close();
        guestPcRef.current = null;
        guestUnsubRef.current?.();
        guestUnsubRef.current = null;
        guestStreamRef.current?.getTracks().forEach((t) => t.stop());
        guestStreamRef.current = null;
        setGuestStream(null);
        setGuestName("");
        // Quita las pistas del invitado de cada espectador (re-negociación)
        const goneIds = Array.from(forwardedIdsRef.current);
        forwardedIdsRef.current.clear();
        pcs.current.forEach((pc, uid) => void renegotiateViewer(channelId, uid, pc, { removeTrackIds: goneIds }));
      }
      return () => { dead = true; };
    }

    (async () => {
      const cloud = await import("./cloud");
      if (dead) return;
      setGuestName(activeGuest.guestName || "Invitado");
      if (!guestPcRef.current) {
        const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
        pc.ontrack = (e) => {
          const st = e.streams[0] ?? new MediaStream([e.track]);
          guestStreamRef.current = st;
          setGuestStream(st);
          if (guestVideoRef.current) { guestVideoRef.current.srcObject = st; guestVideoRef.current.play().catch(() => {}); }
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "failed" || pc.connectionState === "closed") {
            guestPcRef.current = null;
          }
        };
        guestPcRef.current = pc;
        guestUnsubRef.current = cloud.watchGuestSlotForHost(channelId, activeGuest.id, pc);
      }
      // Reenvía la cámara/voz del invitado a los espectadores ya conectados
      const check = () => {
        const st = guestStreamRef.current;
        if (!st) return;
        const tracks = st.getTracks().filter((t) => !forwardedIdsRef.current.has(t.id));
        if (tracks.length === 0) return;
        tracks.forEach((t) => forwardedIdsRef.current.add(t.id));
        pcs.current.forEach((pc, uid) => void renegotiateViewer(channelId, uid, pc, { addTracks: tracks }));
      };
      forwardIv = window.setInterval(check, 800);
      window.setTimeout(check, 300);
    })();
    return () => {
      dead = true;
      if (forwardIv) window.clearInterval(forwardIv);
    };
  }, [activeGuest?.id, channelId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Corazones locales al tocar (el anfitrión también puede dar like)
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const heartId = useRef(0);
  const lastLike = useRef(0);
  const likeCount = (live.likes ?? 0);
  const onScreenTap = (e: React.MouseEvent | React.TouchEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pt = "touches" in e ? e.touches[0] : (e as React.MouseEvent);
    const x = (pt.clientX ?? rect.width / 2) - rect.left;
    const y = (pt.clientY ?? rect.height / 2) - rect.top;
    const id = ++heartId.current;
    setHearts((h) => [...h.slice(-14), { id, x, y }]);
    window.setTimeout(() => setHearts((h) => h.filter((v) => v.id !== id)), 1150);
    const now = Date.now();
    if (now - lastLike.current > 350) {
      lastLike.current = now;
      void bumpLiveLikes(channelId);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col select-none">
      {/* Video del anfitrión + área de tap para dar like */}
      <div className="relative flex-1 w-full" onClick={onScreenTap}>
        <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 w-full h-full object-cover" />
        {/* Ventanita del invitado */}
        {guestStream && (
          <div className="absolute top-3 right-3 z-[70] w-[104px] h-[140px] rounded-2xl overflow-hidden border-2 border-white/40 shadow-2xl bg-black/60">
            <video ref={guestVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <span className="absolute bottom-1 left-1 right-1 text-[9px] font-bold text-white bg-black/60 rounded-full px-1.5 py-0.5 truncate text-center">{guestName}</span>
          </div>
        )}
        {/* Corazones del tap */}
        {hearts.map((h) => <TapHeart key={h.id} x={h.x} y={h.y} />)}
        {/* Animaciones de regalos que ven todos */}
        <LiveGiftOverlay channelId={channelId} />
      </div>

      {/* Encabezado del directo */}
      <div className="absolute top-0 left-0 right-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 bg-gradient-to-b from-black/70 to-transparent z-[75] pointer-events-none">
        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
        </span>
        <span className="text-[12px] font-semibold text-white tabular-nums">{fmtClock(sec)}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="eye" size={14} /> {live.viewers ?? connCount}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="heart" size={14} /> {likeCount}</span>
        <div className="flex-1" />
        <button onClick={endLive} className="text-[12px] font-bold px-3.5 py-2 rounded-full bg-white text-black pointer-events-auto">Terminar</button>
      </div>

      {/* Riel derecho: controles verticales */}
      <div className="absolute right-2.5 bottom-[150px] flex flex-col items-center gap-2.5 z-[76]">
        {pendingCoins > 0 && (
          <span className="text-[11px] font-bold px-2.5 py-1.5 rounded-full text-white shadow-lg" style={{ background: "linear-gradient(90deg,#f59e0b,#ec4899)" }}>
            🎁 {pendingCoins} 🪙
          </span>
        )}
        <button onClick={() => setPanelOpen(true)} className="w-11 h-11 rounded-full bg-white/15 backdrop-blur grid place-items-center text-white" aria-label="Ventanitas">
          <Icon name="users" size={19} />
        </button>
        <button onClick={toggleMic} className={`w-11 h-11 rounded-full grid place-items-center backdrop-blur ${micOn ? "bg-white/15 text-white" : "bg-red-500 text-white"}`} aria-label="Micrófono">
          <Icon name={micOn ? "mic" : "micOff"} size={19} />
        </button>
        <button onClick={toggleCam} className={`w-11 h-11 rounded-full grid place-items-center backdrop-blur ${camOn ? "bg-white/15 text-white" : "bg-red-500 text-white"}`} aria-label="Cámara">
          <Icon name={camOn ? "video" : "videoOff"} size={19} />
        </button>
      </div>

      {/* Parte inferior: comentarios + producto */}
      <div className="absolute bottom-0 left-0 right-0 px-3 pb-[max(env(safe-area-inset-bottom),14px)] space-y-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-8 z-[75]">
        <CommentFeed channelId={channelId} myUid={authUid} myFanLvl={0} />
        <LiveProductBanner channelId={channelId} featuredProductId={live.featuredProductId} canBuy={false} />
        <div className="flex items-center gap-2">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={34} />
          <p className="text-white text-sm font-semibold flex-1 truncate">{s.me.name} · en vivo</p>
          <span className="text-[11px] text-white/70 shrink-0">Toca la pantalla para sumar corazones</span>
        </div>
        <CommentComposer channelId={channelId} myUid={authUid} myName={s.me.name || "Creador"} />
      </div>

      {panelOpen && (
        <VentanitasPanel channelId={channelId} hostUid={authUid || ""} slots={slots} onClose={() => setPanelOpen(false)} toast={toast} />
      )}
    </div>
  );
}

// ============ Espectador: recibe el directo (pantalla vertical inmersiva) ============
function LiveViewer({ channelId, live, onClose }: { channelId: string; live: LiveState; onClose: () => void }) {
  const { s, authUid, toast } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const miniRef = useRef<HTMLVideoElement | null>(null);
  const myMiniRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const guestPcRef = useRef<RTCPeerConnection | null>(null);
  const guestUnsubRef = useRef<(() => void) | null>(null);
  const myCamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [conn, setConn] = useState<"connecting" | "live" | "lost">("connecting");
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [extraVideo, setExtraVideo] = useState<MediaStreamTrack | null>(null);
  const [extraAudio, setExtraAudio] = useState<MediaStreamTrack | null>(null);
  const [slots, setSlots] = useState<GuestSlot[]>([]);
  const [fanCoins, setFanCoins] = useState(0);
  const [myCam, setMyCam] = useState<MediaStream | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const heartId = useRef(0);
  const lastLike = useRef(0);
  const likeCount = live.likes ?? 0;
  const myFanLvl = fanLevelOf(fanCoins);
  const mySlot = slots.find((x) => x.guestUid === authUid) || null;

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
          setRemoteStream(stream);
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

  // Ventanitas: pistas EXTRA que llegan reenviadas por el anfitrión (invitado)
  useEffect(() => {
    if (!remoteStream) return;
    const upd = () => {
      const vt = remoteStream.getVideoTracks();
      const at = remoteStream.getAudioTracks();
      setExtraVideo(vt.length > 1 ? vt[vt.length - 1] : null);
      setExtraAudio(at.length > 1 ? at[at.length - 1] : null);
    };
    remoteStream.onaddtrack = upd;
    remoteStream.onremovetrack = upd;
    upd();
    return () => { remoteStream.onaddtrack = null; remoteStream.onremovetrack = null; };
  }, [remoteStream]);

  useEffect(() => {
    if (extraVideo && miniRef.current) {
      miniRef.current.srcObject = new MediaStream([extraVideo]);
      miniRef.current.play().catch(() => {});
    }
  }, [extraVideo]);
  useEffect(() => {
    if (extraAudio) {
      const a = document.createElement("audio");
      a.srcObject = new MediaStream([extraAudio]);
      a.autoplay = true;
      document.body.appendChild(a);
      return () => { a.srcObject = null; a.remove(); };
    }
  }, [extraAudio]);

  // Invitaciones a ventanita + mi nivel de fan
  useEffect(() => subscribeGuestSlots(channelId, setSlots), [channelId]);
  useEffect(() => subscribeFanLevel(channelId, authUid, setFanCoins), [channelId, authUid]);

  // Aceptar invitación: publico mi cámara en la ventanita
  const acceptInvite = async () => {
    if (!authUid || !mySlot) return;
    try {
      await acceptGuestInvite(channelId, authUid);
      const cam = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      myCamRef.current = cam;
      setMyCam(cam);
      const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
      cam.getTracks().forEach((t) => pc.addTrack(t, cam));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      pc.onicecandidate = (e) => {
        const c = e.candidate;
        if (c) void import("./cloud").then((m) => m.pushGuestIce(channelId, authUid, c.toJSON()));
      };
      guestPcRef.current = pc;
      await writeGuestOffer(channelId, authUid, { type: (offer.type as SdpKind), sdp: (offer.sdp as string) });
      guestUnsubRef.current = watchGuestSlotForGuest(channelId, authUid, pc);
      toast("¡Estás en la ventanita! Todos pueden verte");
    } catch {
      toast("No se pudo abrir tu cámara");
    }
  };

  // Salir de la ventanita (yo mismo)
  const leaveGuest = async () => {
    if (!authUid) return;
    guestPcRef.current?.close(); guestPcRef.current = null;
    guestUnsubRef.current?.(); guestUnsubRef.current = null;
    myCamRef.current?.getTracks().forEach((t) => t.stop()); myCamRef.current = null;
    setMyCam(null);
    await rejectGuestInvite(channelId, authUid).catch(() => {});
    toast("Saliste de la ventanita");
  };

  // Al cerrar el directo, si estoy en ventanita me quito
  useEffect(() => {
    return () => {
      if (myCamRef.current) {
        myCamRef.current.getTracks().forEach((t) => t.stop());
        if (authUid) void rejectGuestInvite(channelId, authUid).catch(() => {});
      }
    };
  }, [channelId, authUid]);

  useEffect(() => {
    if (myCam && myMiniRef.current) {
      myMiniRef.current.srcObject = myCam;
      myMiniRef.current.play().catch(() => {});
    }
  }, [myCam]);

  // Tap-to-like con corazones flotantes
  const onScreenTap = (e: React.MouseEvent | React.TouchEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pt = "touches" in e ? e.touches[0] : (e as React.MouseEvent);
    const x = (pt.clientX ?? rect.width / 2) - rect.left;
    const y = (pt.clientY ?? rect.height / 2) - rect.top;
    const id = ++heartId.current;
    setHearts((h) => [...h.slice(-14), { id, x, y }]);
    window.setTimeout(() => setHearts((h) => h.filter((v) => v.id !== id)), 1150);
    const now = Date.now();
    if (now - lastLike.current > 350) {
      lastLike.current = now;
      void bumpLiveLikes(channelId);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col select-none">
      {/* Video + área de tap para dar like */}
      <div className="relative flex-1 w-full" onClick={onScreenTap}>
        <video ref={videoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
        {/* Ventanita del invitado (reenviada por el anfitrión) */}
        {extraVideo && (
          <div className="absolute top-3 right-3 z-[70] w-[104px] h-[140px] rounded-2xl overflow-hidden border-2 border-white/40 shadow-2xl bg-black/60">
            <video ref={miniRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <span className="absolute bottom-1 left-1 right-1 text-[9px] font-bold text-white bg-black/60 rounded-full px-1.5 py-0.5 truncate text-center">Invitado</span>
          </div>
        )}
        {/* Mi propia cámara si estoy en la ventanita */}
        {myCam && (
          <div className="absolute top-3 right-3 z-[71] w-[84px] h-[112px] rounded-2xl overflow-hidden border-2 border-emerald-400/70 shadow-2xl bg-black/60">
            <video ref={myMiniRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <span className="absolute bottom-1 left-1 right-1 text-[9px] font-bold text-white bg-black/60 rounded-full px-1.5 py-0.5 truncate text-center">Tú</span>
          </div>
        )}
        {hearts.map((h) => <TapHeart key={h.id} x={h.x} y={h.y} />)}
        <LiveGiftOverlay channelId={channelId} />
        {conn !== "live" && (
          <div className="absolute inset-0 grid place-items-center pointer-events-none z-[60]">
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
      </div>

      {/* Invitación a la ventanita */}
      {mySlot?.status === "invited" && !myCam && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[190px] z-[92] w-[min(90%,360px)] rounded-3xl bg-[var(--bg)] border border-line p-4 shadow-2xl">
          <p className="text-sm font-bold text-center">¡{live.hostName} te invitó a su ventanita!</p>
          <p className="text-[11px] text-dim text-center mt-0.5">Si aceptas, tu cámara se ve en el directo y puedes ganar regalos.</p>
          <div className="flex gap-2 mt-3">
            <button onClick={() => void acceptInvite()} className="flex-1 grad text-white font-bold rounded-2xl py-2.5 text-sm active:scale-95 transition">Aceptar</button>
            <button onClick={() => authUid && void rejectGuestInvite(channelId, authUid)} className="flex-1 bg-white/10 text-dim font-bold rounded-2xl py-2.5 text-sm">No, gracias</button>
          </div>
        </div>
      )}

      {/* Encabezado */}
      <div className="absolute top-0 left-0 right-0 flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 bg-gradient-to-b from-black/70 to-transparent z-[75] pointer-events-none">
        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
        </span>
        <span className="text-[12px] font-semibold text-white tabular-nums">{fmtClock(Math.max(0, Math.floor((Date.now() - (live.startedAt || Date.now())) / 1000)))}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="eye" size={14} /> {live.viewers}</span>
        <span className="text-[12px] text-white/80 flex items-center gap-1"><Icon name="heart" size={14} /> {likeCount}</span>
        <div className="flex-1" />
        <button onClick={onClose} className="text-[12px] font-bold px-3.5 py-2 rounded-full bg-white text-black pointer-events-auto shrink-0">Cerrar</button>
      </div>

      {/* Info del creador + seguir */}
      <div className="absolute left-3 top-[calc(env(safe-area-inset-top,0px)+52px)] z-[75] pointer-events-auto max-w-[60%]">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-full grad grid place-items-center text-white text-sm font-bold shrink-0">
            {(live.hostName || "C").slice(0, 1).toUpperCase()}
          </span>
          <p className="text-white text-[13px] font-bold truncate">{live.hostName}</p>
        </div>
        <div className="mt-1.5 ml-1">
          <FollowButton hostUid={live.hostUid} hostName={live.hostName} compact />
        </div>
        {myFanLvl > 0 && (
          <span className="inline-block mt-1.5 text-[10px] font-extrabold px-2 py-1 rounded-full text-white" style={{ background: "linear-gradient(90deg,#f59e0b,#ec4899)" }}>
            {FAN_NAMES[myFanLvl]} · nivel {myFanLvl}
          </span>
        )}
      </div>

      {/* Riel derecho: like / comentar / regalos */}
      <div className="absolute right-2.5 bottom-[150px] flex flex-col items-center gap-3 z-[76]">
        <button onClick={() => { void bumpLiveLikes(channelId); const id = ++heartId.current; setHearts((h) => [...h.slice(-14), { id, x: window.innerWidth - 70, y: window.innerHeight * 0.55 }]); window.setTimeout(() => setHearts((h) => h.filter((v) => v.id !== id)), 1150); }}
          className="flex flex-col items-center gap-0.5" aria-label="Me gusta">
          <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur grid place-items-center text-white"><Icon name="heart" size={21} /></span>
          <span className="text-[10px] text-white font-semibold">{likeCount}</span>
        </button>
        <button onClick={() => inputRef.current?.focus()} className="flex flex-col items-center gap-0.5" aria-label="Comentar">
          <span className="w-11 h-11 rounded-full bg-white/15 backdrop-blur grid place-items-center text-white"><Icon name="comment" size={20} /></span>
          <span className="text-[10px] text-white font-semibold">Comentar</span>
        </button>
        <div className="flex flex-col items-center gap-0.5">
          <GiftBar channelId={channelId} hostUid={live.hostUid} />
        </div>
        {mySlot?.status === "accepted" && myCam && (
          <button onClick={() => void leaveGuest()} className="text-[10px] font-bold px-2.5 py-1.5 rounded-full bg-rose-500/25 text-rose-300">Salir ventanita</button>
        )}
      </div>

      {/* Parte inferior: comentarios + producto + escribir */}
      <div className="absolute bottom-0 left-0 right-0 px-3 pb-[max(env(safe-area-inset-bottom),14px)] space-y-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-8 z-[75]">
        <CommentFeed channelId={channelId} myUid={authUid} myFanLvl={myFanLvl} />
        <LiveProductBanner channelId={channelId} featuredProductId={live.featuredProductId} canBuy />
        <CommentComposer channelId={channelId} myUid={authUid} myName={s.me.name || "Usuario"} inputRef={inputRef} />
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
