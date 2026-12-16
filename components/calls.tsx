// Módulo Llamadas: registro, llamadas de voz/video/grupales con cámara real
"use client";
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import type { ActiveCall } from "./types";
import { Avatar, EmptyState, GroupAvatar, Modal, Sheet } from "./ui";
import { Icon } from "./icons";
import { fmtClock, fmtDayTime, gradCss } from "./data";

export function CallsTab() {
  const { s, setCall, toast } = useStore();
  const [pickOpen, setPickOpen] = useState(false);
  const [groupPickOpen, setGroupPickOpen] = useState(false);

  const start = (peerId: string, peerKind: "contact" | "group", kind: "audio" | "video") => {
    setCall({ peerId, peerKind, kind, direction: "out", phase: "outgoing", startedAt: Date.now() });
    setPickOpen(false);
    setGroupPickOpen(false);
  };

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Llamadas</h2>

        <div className="grid grid-cols-2 gap-2 mb-5">
          <button onClick={() => setPickOpen(true)} className="grad text-white font-semibold rounded-2xl py-3.5 flex items-center justify-center gap-2 active:scale-95 transition shadow-lg shadow-black/30">
            <Icon name="phone" size={17} /> Nueva llamada
          </button>
          <button onClick={() => setGroupPickOpen(true)} className="bg-surface border border-line rounded-2xl py-3.5 flex items-center justify-center gap-2 font-semibold text-sm active:scale-95 transition">
            <Icon name="users" size={17} /> Llamada grupal
          </button>
        </div>

        <p className="text-xs font-bold text-dim uppercase tracking-wide mb-1">Recientes</p>
        {s.calls.length === 0 && <EmptyState icon="phone" title="Sin llamadas" desc="Tus llamadas recientes aparecerán aquí" />}
        {s.calls.map((r) => {
          const name = r.peerKind === "group"
            ? s.chats.find((c) => c.id === r.peerId)?.name ?? "Grupo"
            : s.contacts.find((c) => c.id === r.peerId)?.name ?? "Contacto";
          const grad = r.peerKind === "group" ? (["#8b5cf6", "#22d3ee"] as [string, string]) : s.contacts.find((c) => c.id === r.peerId)?.grad ?? (["#8b5cf6", "#ec4899"] as [string, string]);
          const photo = r.peerKind === "group" ? undefined : s.contacts.find((c) => c.id === r.peerId)?.photo;
          return (
            <div key={r.id} className="flex items-center gap-3 px-2 py-3 rounded-2xl hover:bg-white/5">
              {r.peerKind === "group"
                ? <GroupAvatar name={name} grad={grad} size={44} />
                : <Avatar name={name} grad={grad} photo={photo} size={44} />}
              <div className="flex-1 min-w-0">
                <p className={`font-semibold text-sm truncate ${r.missed ? "text-rose-400" : ""}`}>{name}</p>
                <p className="text-xs text-dim flex items-center gap-1.5">
                  <Icon name={r.direction === "in" ? (r.missed ? "phoneMissed" : "phoneIn") : "phone"} size={13} className={r.missed ? "text-rose-400" : "text-emerald-400"} />
                  {r.direction === "in" ? "Entrante" : "Saliente"} · {fmtDayTime(r.time)}
                  {!r.missed && <span className="inline-flex items-center gap-1"><Icon name="clock" size={12} /> {fmtClock(r.durationSec)}</span>}
                </p>
              </div>
              <button
                onClick={() => setCall({ peerId: r.peerId, peerKind: r.peerKind, kind: r.kind, direction: "out", phase: "outgoing", startedAt: Date.now(), participants: r.peerKind === "group" ? (s.chats.find((c) => c.id === r.peerId)?.members ?? []) : undefined })}
                className="w-10 h-10 rounded-full grid place-items-center text-white shrink-0 active:scale-90 transition"
                style={{ background: "var(--accent)" }}
                aria-label={`Volver a llamar a ${name}`}>
                <Icon name={r.kind === "video" ? "video" : "phone"} size={17} />
              </button>
            </div>
          );
        })}
      </div>

      <PickContactSheet open={pickOpen} onClose={() => setPickOpen(false)} onPick={(id) => start(id, "contact", "audio")} kind="audio" />
      <PickGroupSheet open={groupPickOpen} onClose={() => setGroupPickOpen(false)} onStart={start} />
    </div>
  );
}

function PickContactSheet({ open, onClose, onPick, kind }: { open: boolean; onClose: () => void; onPick: (id: string) => void; kind: "audio" | "video" }) {
  const { s } = useStore();
  const contacts = s.contacts.filter((c) => c.distanceKm === undefined || c.matched);
  return (
    <Sheet open={open} onClose={onClose} title={kind === "audio" ? "Llamar a..." : "Videollamar a..."}>
      {contacts.map((c) => (
        <button key={c.id} onClick={() => { onPick(c.id); onClose(); }}
          className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
          <Avatar name={c.name} grad={c.grad} photo={c.photo} size={44} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{c.name}</p>
            <p className="text-xs text-dim">{c.online ? "En línea" : "Visto hace un rato"}</p>
          </div>
          <Icon name={kind === "video" ? "video" : "phone"} size={18} className="text-dim" />
        </button>
      ))}
    </Sheet>
  );
}

function PickGroupSheet({ open, onClose, onStart }: {
  open: boolean; onClose: () => void;
  onStart: (peerId: string, peerKind: "contact" | "group", kind: "audio" | "video") => void;
}) {
  const { s, setCall, toast } = useStore();
  const [kind, setKind] = useState<"audio" | "video">("video");
  const groups = s.chats.filter((c) => c.type === "group");
  return (
    <Sheet open={open} onClose={onClose} title="Llamada grupal">
      <div className="flex items-center gap-2 bg-surface2 border border-line rounded-2xl p-1 mb-3">
        <button onClick={() => setKind("video")} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${kind === "video" ? "grad text-white" : "text-dim"}`}>Video llamada</button>
        <button onClick={() => setKind("audio")} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition ${kind === "audio" ? "grad text-white" : "text-dim"}`}>Solo voz</button>
      </div>
      {groups.map((g) => (
        <button key={g.id} onClick={() => { onStart(g.id, "group", kind); onClose(); }}
          className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
          <GroupAvatar name={g.name ?? "Grupo"} grad={["#8b5cf6", "#22d3ee"]} size={44} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{g.name}</p>
            <p className="text-xs text-dim">{g.members.length + 1} participantes</p>
          </div>
          <Icon name={kind === "video" ? "video" : "phone"} size={18} className="text-dim" />
        </button>
      ))}
      <p className="text-xs text-dim mt-2">Crea grupos desde la pestaña de Chats para llamarlos aquí.</p>
    </Sheet>
  );
}

// ============ Overlay de llamada en curso ============
export function CallOverlay() {
  const { s, call, setCall, contactById, toast, addCallRecord } = useStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [sec, setSec] = useState(0);
  const [remoteReady, setRemoteReady] = useState(false);
  const [connectedTiles, setConnectedTiles] = useState<string[]>([]);
  const [swError, setSwError] = useState(false);

  const isGroup = call?.peerKind === "group";
  const peer = isGroup
    ? s.chats.find((c) => c.id === call?.peerId)
    : s.contacts.find((c) => c.id === call?.peerId);
  const peerName = isGroup ? (peer as any)?.name ?? "Grupo" : (peer as any)?.name ?? "Contacto";
  const members = isGroup ? (peer as any)?.members ?? [] : [];

  // Fases de la llamada saliente
  useEffect(() => {
    if (!call || call.phase !== "outgoing") return;
    setRemoteReady(false);
    const ring = window.setTimeout(() => setRemoteReady(true), 1800);
    const connect = window.setTimeout(() => setCall((c: ActiveCall | null) => (c ? { ...c, phase: "active", startedAt: Date.now() } : c)), 3400);
    return () => { window.clearTimeout(ring); window.clearTimeout(connect); };
  }, [call?.id, call?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Temporizador
  useEffect(() => {
    if (!call || call.phase !== "active") return;
    const iv = window.setInterval(() => setSec((x) => x + 1), 1000);
    return () => window.clearInterval(iv);
  }, [call?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cámara para video
  useEffect(() => {
    const wantCam = call?.kind === "video" && call.phase === "active" && !camOff && !isGroupCallRemoteOnly();
    if (!wantCam) { stopStream(); return; }
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: true });
        streamRef.current = stream;
        setSwError(false);
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      } catch { setSwError(true); }
    })();
    return () => stopStream();
    function isGroupCallRemoteOnly() { return false; }
  }, [call?.kind, call?.phase, camOff, facing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Los integrantes se conectan escalonados en llamadas grupales
  useEffect(() => {
    if (!isGroup || call?.phase !== "active") return;
    setConnectedTiles([]);
    members.forEach((m: string, i: number) => {
      window.setTimeout(() => setConnectedTiles((t) => [...t, m]), 1200 + i * 1400);
    });
  }, [isGroup, call?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopStream = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };

  if (!call) return null;

  const end = (missed = false) => {
    const wasActive = call.phase === "active";
    addCallRecord({
      peerId: call.peerId, peerKind: call.peerKind, kind: call.kind,
      direction: call.direction, missed: missed || !wasActive,
      time: Date.now(), durationSec: wasActive ? sec : 0,
    });
    stopStream();
    setCall({ ...call, phase: "ended" });
    window.setTimeout(() => setCall(null), 1100);
  };

  const accept = () => {
    setCall({ ...call, phase: "active", startedAt: Date.now() });
    setSec(0);
  };

  const toggleMute = () => {
    const stream = streamRef.current;
    stream?.getAudioTracks().forEach((t) => { t.enabled = muted; });
    setMuted((m) => !m);
  };

  const toggleCam = () => {
    if (camOff) { setCamOff(false); }
    else { stopStream(); setCamOff(true); }
  };

  const isVideo = call.kind === "video";

  return (
    <div className="fixed inset-0 z-[90] bg-[#0a0a18] flex flex-col overflow-hidden">
      {/* Fondo */}
      <div className="absolute inset-0" style={{ background: isGroup ? gradCss(["#312e81", "#0a0a18"]) : gradCss(["#1e1b4b", "#0a0a18"]) }} />

      {/* Video remoto simulado o mi cámara */}
      {isVideo && call.phase === "active" && (
        <div className="absolute inset-0">
          {!camOff && !swError
            ? <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover scale-x-100" playsInline muted />
            : <div className="absolute inset-0 grid place-items-center bg-black/40">
                <div className="text-center">
                  <Avatar name={peerName} grad={isGroup ? ["#8b5cf6", "#22d3ee"] : (peer as any)?.grad ?? ["#8b5cf6", "#ec4899"]} photo={isGroup ? undefined : (peer as any)?.photo} size={110} />
                  <p className="text-white/60 text-sm mt-4">{swError ? "Sin acceso a cámara. Continuando solo con audio" : "Cámara apagada"}</p>
                </div>
              </div>}
          {isVideo && !camOff && !swError && (
            <div className="absolute top-3 right-3 bg-black/50 text-white/80 text-[10px] font-bold px-2.5 py-1 rounded-full">
              TU CÁMERA · {facing === "user" ? "FRONTAL" : "TRASERA"}
            </div>
          )}
        </div>
      )}
      {!isVideo && call.phase === "active" && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex items-end gap-1.5 h-24 mt-64 overflow-hidden opacity-70">
            {Array.from({ length: 22 }).map((_, i) => (
              <span key={i} className="w-[4px] rounded-full bg-white/60" style={{ height: `${6 + Math.abs(Math.sin((i + sec) * 0.9)) * 70}px`, transition: "height .15s" }} />
            ))}
          </div>
        </div>
      )}

      {/* Contenido */}
      <div className="relative z-10 flex flex-col h-full">
        <div className="pt-[max(env(safe-area-inset-top),28px)] text-center px-6">
          {call.phase !== "active" && (
            <>
              {!isVideo && (
                <div className="mx-auto mt-10 mb-6 w-fit">
                  <Avatar name={peerName} grad={isGroup ? ["#8b5cf6", "#22d3ee"] : (peer as any)?.grad ?? ["#8b5cf6", "#ec4899"]} photo={isGroup ? undefined : (peer as any)?.photo} size={128} />
                </div>
              )}
              <h2 className="text-white text-3xl font-bold">{peerName}</h2>
              <p className="text-white/70 mt-2 text-sm">
                {call.phase === "incoming" && "Llamada entrante..."}
                {call.phase === "outgoing" && (remoteReady ? "Sonando..." : "Llamando...")}
                {call.phase === "ended" && "Llamada finalizada"}
              </p>
            </>
          )}
          {call.phase === "active" && (
            <div className="flex items-center justify-between px-1 pt-2">
              <div className="text-left">
                <p className="text-white font-semibold">{peerName}</p>
                <p className="text-white/70 text-xs tabular-nums">{fmtClock(sec)} · {isVideo ? "Videollamada" : "Llamada de voz"}</p>
              </div>
              {muted && <span className="text-[10px] font-bold bg-white/15 text-white px-2.5 py-1 rounded-full">SILENCIADO</span>}
            </div>
          )}
        </div>

        {/* Cuadros de participantes grupales */}
        {isGroup && call.phase === "active" && (
          <div className="flex-1 grid grid-cols-2 gap-2.5 px-5 py-4 content-start">
            <div className={`relative rounded-2xl overflow-hidden bg-black/40 border ${swError || camOff ? "" : "border-white/30"}`}>
              {!camOff && !swError && isVideo
                ? <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted />
                : <div className="absolute inset-0 grid place-items-center">
                    <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={44} />
                  </div>}
              <span className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-white bg-black/50 px-2 py-0.5 rounded-full">
                Tú {muted ? "· silenciado" : ""}
              </span>
            </div>
            {members.map((m: string) => {
              const c = contactById(m);
              const connected = connectedTiles.includes(m);
              return (
                <div key={m} className="relative rounded-2xl overflow-hidden bg-black/40 border border-white/15">
                  <div className="absolute inset-0 grid place-items-center">
                    <div className="text-center">
                      <Avatar name={c?.name ?? "?"} grad={c?.grad ?? ["#8b5cf6", "#ec4899"]} photo={c?.photo} size={56} />
                      {connected && <span className="block mt-2 w-8 h-8 mx-auto rounded-full bg-white/10 text-white/80 grid place-items-center"><Icon name="mic" size={14} /></span>}
                    </div>
                  </div>
                  <span className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-white bg-black/50 px-2 py-0.5 rounded-full">
                    {c?.name.split(" ")[0] ?? "?"} {connected ? "" : "· conectando..."}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {!isGroup && call.phase === "active" && <div className="flex-1" />}

        {/* Controles */}
        <div className="px-6 pb-[max(env(safe-area-inset-bottom),26px)]">
          {call.phase === "incoming" ? (
            <div className="flex items-center justify-center gap-16">
              <button onClick={() => end(true)} className="w-[68px] h-[68px] rounded-full bg-rose-500 grid place-items-center text-white active:scale-90 transition" aria-label="Rechazar">
                <Icon name="phoneOff" size={26} />
              </button>
              <button onClick={accept} className="w-[68px] h-[68px] rounded-full bg-emerald-500 grid place-items-center text-white active:scale-90 transition animate-pulse" aria-label="Aceptar">
                <Icon name="phone" size={26} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-4">
              {call.phase === "active" && (
                <>
                  <CallCtlBtn active={muted} icon={muted ? "micOff" : "mic"} label="Silenciar" onClick={toggleMute} />
                  {isVideo && <CallCtlBtn active={camOff} icon={camOff ? "videoOff" : "video"} label="Cámara" onClick={toggleCam} />}
                  <CallCtlBtn active={false} icon="switch" label="Girar" onClick={() => { const f = facing === "user" ? "environment" : "user"; setFacing(f); }} />
                  <CallCtlBtn active={false} icon="volume" label="Altavoz" onClick={() => toast("Altavoz activado")} />
                </>
              )}
              <button onClick={() => end(false)} className="w-[68px] h-[68px] rounded-full bg-rose-500 grid place-items-center text-white active:scale-90 transition" aria-label="Colgar">
                <Icon name="phoneOff" size={26} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CallCtlBtn({ active, icon, label, onClick }: { active: boolean; icon: string; label: string; onClick: () => void }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={onClick}
        className={`w-[58px] h-[58px] rounded-full grid place-items-center active:scale-90 transition ${active ? "bg-white text-black" : "bg-white/15 text-white"}`}
        aria-label={label}
      >
        <Icon name={icon} size={22} />
      </button>
      <span className="text-[10px] text-white/60">{label}</span>
    </div>
  );
}
