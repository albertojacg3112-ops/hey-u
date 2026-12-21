// ============================================================
// ZWISH · ver películas y videos en grupo para Hey U! (función original de Hey U!)
//
// Vive dentro del botón "+" → "Zwish · Ver en grupo".
//  • Crea una sala, pega el enlace del video (o un video .mp4) y
//    todos la ven SINCRONIZADA: quien controla mueve el video y
//    los demás lo siguen al segundo.
//  • Cola de videos, control compartido opcional, chat en vivo,
//    reacciones flotantes y VOZ entre los conectados (WebRTC malla).
//  • Código corto de 5 letras para invitar a la sala.
// ============================================================
"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { Avatar } from "./ui";
import { fmtClock } from "./data";
import { RTC_ICE_SERVERS } from "./firebase-config";
import {
  cineCreateRoom, cineFindRoomByCode, subscribeCineRooms, subscribeCineRoom, cineUpdateRoom,
  cineQueueAdd, cineQueueRemove, cineMember, subscribeCineMembers, cineSendChat, subscribeCineChat,
  cineVoiceEnsure, cineVoiceLeave, cineVoiceOffer, cineVoiceAnswer, cineVoiceIce, subscribeCineVoice,
  type CineRoomInfo, type CineVideo, type CineMember, type CineChatMsg,
} from "./cloud";

declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; }
}

// ---------- Utilidades de video ----------
function youtubeId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const h = u.hostname.replace(/^www\./, "").toLowerCase();
    if (h === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
      if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/") || u.pathname.startsWith("/live/")) {
        return u.pathname.split("/")[2] || null;
      }
      return u.searchParams.get("v") || null;
    }
    return null;
  } catch { return null; }
}

function isFileVideo(url: string): boolean {
  return /\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(url.trim());
}

function parseVideoUrl(url: string): { kind: "youtube" | "file"; videoId?: string } | null {
  const id = youtubeId(url);
  if (id && id.length >= 6) return { kind: "youtube", videoId: id };
  if (isFileVideo(url)) return { kind: "file" };
  return null;
}

function thumbOf(v?: CineVideo | null): string | null {
  if (v?.kind === "youtube" && v.videoId) return `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`;
  return null;
}

// Título del video vía el servidor de Hey U! (evita CORS); si falla, un nombre amable
async function fetchTitle(url: string, fallback: string): Promise<string> {
  try {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, { signal: ctl.signal });
    window.clearTimeout(timer);
    const d = await r.json();
    const t = String(d?.title ?? "").replace(/\s*-\s*YouTube\s*$/i, "").trim();
    if (t && t.length > 2) return t.slice(0, 120);
  } catch { /* sin título */ }
  return fallback;
}

function videoKey(): string {
  return Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

// Carga perezosa de la API oficial del reproductor embebido (una sola vez)
let ytPromise: Promise<any> | null = null;
function loadYT(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytPromise) {
    ytPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch { /* */ } resolve(window.YT); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      document.head.appendChild(s);
      // Red de seguridad por si el evento ya pasó
      window.setTimeout(() => { if (window.YT?.Player) resolve(window.YT); }, 12000);
    });
  }
  return ytPromise;
}

const REACTIONS = ["❤️", "😂", "😮", "👏", "🔥", "🎉"];
const DEFAULT_GRAD: [string, string] = ["#f97316", "#fbbf24"];
const MAX_VOICE_PEERS = 7; // el usuario + 7 más con micrófono abierto

// ============================================================
// ENTRADA · CineSheet (lista de salas, crear, unirse por código)
// ============================================================
export function CineSheet({ onClose }: { onClose: () => void }) {
  const { authUid, s, toast } = useStore();
  const [rooms, setRooms] = useState<CineRoomInfo[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [codeIn, setCodeIn] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeCineRooms(setRooms), []);

  const parsed = useMemo(() => (url.trim() ? parseVideoUrl(url) : null), [url]);

  const create = async () => {
    if (!authUid) { toast("Entra con tu cuenta para crear una sala"); return; }
    const u = url.trim();
    const vid = parseVideoUrl(u);
    if (!vid) { toast("Pega un enlace de video o un archivo .mp4 válido"); return; }
    setBusy(true);
    try {
      const title = await fetchTitle(u, vid.kind === "youtube" ? "Video en línea" : "Video");
      const video: CineVideo = {
        key: videoKey(), kind: vid.kind, videoId: vid.videoId, url: u, title,
        addedBy: authUid, addedByName: (s.me.name || "Anfitrión").slice(0, 40),
      };
      const id = await cineCreateRoom({ uid: authUid, name: s.me.name || "Anfitrión" }, name.trim() || "Sala de cine", video);
      setOpenId(id);
    } catch {
      toast("No se pudo crear la sala; revisa tu conexión");
    }
    setBusy(false);
  };

  const joinByCode = async () => {
    if (!codeIn.trim()) return;
    setBusy(true);
    const id = await cineFindRoomByCode(codeIn);
    setBusy(false);
    if (id) setOpenId(id);
    else toast("No encontré una sala activa con ese código");
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setUrl(t.trim());
      else toast("El portapapeles está vacío");
    } catch { toast("No pude leer el portapapeles; pega el link a mano"); }
  };

  if (openId) return <CineRoom roomId={openId} onClose={onClose} />;

  return (
    <div className="fixed inset-0 z-[126] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver"><Icon name="left" size={20} /></button>
        <div>
          <h1 className="font-bold leading-tight">Zwish · Ver en grupo</h1>
          <p className="text-[10px] text-dim">películas y videos sincronizados con tus amigos</p>
        </div>
        <span className="ml-auto text-[10px] font-bold px-2.5 py-1.5 rounded-full bg-red-500/15 text-red-400">En vivo</span>
      </header>

      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4">
        {/* Salas activas ahora */}
        <section>
          <p className="text-xs font-bold mb-2">Salas activas ahora</p>
          {rooms.length === 0 ? (
            <p className="text-[11px] text-dim bg-surface border border-line rounded-2xl p-4">
              Todavía no hay salas abiertas. Crea la primera y comparte tu código.
            </p>
          ) : (
            <div className="space-y-2">
              {rooms.map((r) => {
                const cur = r.queue[r.current] ?? null;
                const th = thumbOf(cur);
                return (
                  <button key={r.id} onClick={() => setOpenId(r.id)}
                    className="w-full flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 text-left hover:bg-white/5 active:scale-[.99] transition">
                    <span className="relative w-24 h-14 rounded-xl overflow-hidden bg-white/5 shrink-0 grid place-items-center">
                      {th ? <img src={th} alt="" className="w-full h-full object-cover" /> : <Icon name="play" size={20} className="text-dim" />}
                      {r.playing && <span className="absolute bottom-1 left-1 text-[8px] font-extrabold px-1.5 py-0.5 rounded bg-red-600 text-white">EN VIVO</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-sm truncate">{r.name}</span>
                      <span className="block text-[10px] text-dim truncate">{cur ? cur.title : "Sala vacía"} · anfitrión {r.hostName}</span>
                    </span>
                    <span className="shrink-0 text-[10px] font-extrabold tracking-widest text-dim">{r.code}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Unirse con código */}
        <section className="rounded-3xl border border-line bg-surface p-4">
          <p className="text-xs font-bold mb-2">Unirme con código</p>
          <div className="flex gap-2">
            <input value={codeIn} onChange={(e) => setCodeIn(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
              placeholder="ABC12" inputMode="text" autoCapitalize="characters"
              className="flex-1 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm font-extrabold tracking-[.3em] uppercase outline-none focus:border-[var(--accent)]" />
            <button onClick={joinByCode} disabled={busy || codeIn.length < 4}
              className="border border-line font-bold rounded-2xl px-4 text-sm hover:bg-white/5 transition disabled:opacity-50">Unirme</button>
          </div>
        </section>

        {/* Crear sala */}
        {!creating ? (
          <button onClick={() => setCreating(true)} className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm">
            Crear una sala nueva
          </button>
        ) : (
          <section className="rounded-3xl border border-line bg-surface p-4 space-y-3">
            <p className="text-xs font-bold">Nueva sala</p>
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder="Nombre de la sala (ej: Noche de películas)"
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />
            <div className="flex gap-2">
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enlace de video o archivo .mp4"
                inputMode="url" autoCapitalize="off" spellCheck={false}
                className="flex-1 min-w-0 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />
              <button onClick={paste} className="border border-line rounded-2xl px-3 text-dim hover:bg-white/5 transition" aria-label="Pegar link"><Icon name="clip" size={18} /></button>
            </div>
            {url.trim() && !parsed && (
              <p className="text-[10px] text-amber-400">Ese enlace no se ve válido: usa el enlace del video que quieres compartir (formato /watch o youtu.be) o un archivo .mp4</p>
            )}
            {parsed?.kind === "youtube" && parsed.videoId && (
              <div className="flex items-center gap-2.5 bg-white/5 rounded-2xl p-2">
                <img src={`https://i.ytimg.com/vi/${parsed.videoId}/mqdefault.jpg`} alt="" className="w-20 h-12 rounded-lg object-cover" />
                <p className="text-[11px] text-dim">Video detectado · listo para la sala</p>
              </div>
            )}
            <button onClick={create} disabled={busy || !parsed}
              className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm disabled:opacity-60">
              {busy ? "Preparando la sala…" : "Abrir sala y ver juntos"}
            </button>
            <p className="text-[10px] text-dim leading-relaxed">
              Verás un código de 5 letras para invitar. Quien crea la sala controla el video; puede activar el control compartido para que todos muevan la película.
            </p>
          </section>
        )}

        <p className="text-[10px] text-dim text-center pb-2">
          Zwish está dentro del botón ＋ de Hey U! · ve películas, series y videos con tus amigos aunque estén lejos
        </p>
      </div>
    </div>
  );
}

// ============================================================
// SALA · CineRoom (el "cine" sincronizado)
// ============================================================
export function CineRoom({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  const { authUid, s, toast } = useStore();
  const [room, setRoom] = useState<CineRoomInfo | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [members, setMembers] = useState<CineMember[]>([]);
  const [chat, setChat] = useState<CineChatMsg[]>([]);
  const [panel, setPanel] = useState<null | "queue" | "people">(null);
  const [floaters, setFloaters] = useState<{ id: number; emoji: string; left: number }[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const me = useMemo(() => ({
    uid: authUid ?? "",
    name: s.me.name || "Invitado",
    grad: s.me.grad ?? DEFAULT_GRAD,
    photo: s.me.photo,
  }), [authUid, s.me.name, s.me.grad, s.me.photo]);

  // Sala en tiempo real
  useEffect(() => subscribeCineRoom(roomId, (r) => {
    setLoaded(true);
    if (!r || !r.active) setRoom((prev) => (prev && prev.active === false ? prev : r));
    else setRoom(r);
  }), [roomId]);

  // Presencia (latido)
  useEffect(() => {
    if (!authUid || !roomId) return;
    const { beat, leave } = cineMember(roomId, me);
    const t = window.setInterval(() => void beat(), 10000);
    const bye = () => { void leave(); };
    window.addEventListener("pagehide", bye);
    return () => { window.clearInterval(t); window.removeEventListener("pagehide", bye); void leave(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, authUid]);

  useEffect(() => subscribeCineMembers(roomId, setMembers), [roomId]);
  useEffect(() => subscribeCineChat(roomId, setChat), [roomId]);

  // Auto-scroll del chat al final
  const chatBoxRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = chatBoxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat]);

  // Reacciones flotantes (las que llegan de otros)
  useEffect(() => {
    for (const m of chat) {
      if (seenRef.current.has(m.id)) continue;
      seenRef.current.add(m.id);
      if (m.kind !== "react") continue;
      if (m.uid === authUid) continue; // la mía ya flotó al tocarla
      if (Date.now() - m.at > 7000) continue;
      const id = Date.now() + Math.random();
      setFloaters((f) => [...f.slice(-14), { id, emoji: m.text.slice(0, 3), left: 20 + Math.random() * 60 }]);
      window.setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 2700);
    }
  }, [chat, authUid]);

  const voice = useVoiceMesh(roomId, authUid, () => toast("No pudimos usar tu micrófono; revisa el permiso"));

  const isHost = !!room && room.hostUid === authUid;
  const canControl = !!room && (room.hostUid === authUid || room.sharedControl);

  const roomRef = useRef<CineRoomInfo | null>(null);
  roomRef.current = room;

  const react = (emoji: string) => {
    const id = Date.now() + Math.random();
    setFloaters((f) => [...f.slice(-14), { id, emoji, left: 20 + Math.random() * 60 }]);
    window.setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 2700);
    if (authUid) void cineSendChat(roomId, { uid: authUid, name: me.name, grad: me.grad, text: emoji, kind: "react" }).catch(() => {});
  };

  const advance = useCallback(() => {
    const r = roomRef.current;
    if (!r || r.queue.length === 0) return;
    if (r.current + 1 < r.queue.length) {
      void cineUpdateRoom(roomId, { current: r.current + 1, playing: true, pos: 0, posAt: Date.now() });
    } else {
      void cineUpdateRoom(roomId, { playing: false, pos: r.pos });
    }
  }, [roomId]);

  // Cerrar / salir de la sala
  const closeRoom = async () => {
    if (isHost) {
      if (!window.confirm("¿Cerrar la sala para todos?")) return;
      try { await cineUpdateRoom(roomId, { active: false, playing: false }); } catch { /* */ }
      void voice.leave();
      onClose();
    } else {
      void voice.leave();
      onClose();
    }
  };

  if (loaded && (!room || !room.active)) {
    return (
      <div className="fixed inset-0 z-[128] bg-[#07070c] grid place-items-center px-8 text-center">
        <div>
          <p className="text-2xl font-extrabold text-white">La sala se cerró</p>
          <p className="text-sm text-white/50 mt-2">El anfitrión terminó la función.</p>
          <button onClick={onClose} className="grad text-white font-bold rounded-2xl px-6 py-3 mt-6 text-sm">Volver</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[128] bg-[#07070c] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <style>{`@keyframes cine-float { 0% { transform: translateY(0) scale(.9); opacity: 0 } 12% { opacity: 1 } 100% { transform: translateY(-48vh) scale(1.4); opacity: 0 } }`}</style>

      {/* Encabezado */}
      <header className="flex items-center gap-2 px-3 py-2.5 border-b border-white/10 shrink-0">
        <button onClick={closeRoom} className="p-2 rounded-full hover:bg-white/10 text-white" aria-label="Salir de la sala"><Icon name="left" size={20} /></button>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-white text-sm truncate">{room?.name ?? "Conectando…"}</p>
          <p className="text-[10px] text-white/45 truncate">
            {isHost ? "Eres el anfitrión · tú controlas" : canControl ? "Control compartido" : `Anfitrión: ${room?.hostName ?? ""}`}
          </p>
        </div>
        {room?.code && (
          <button onClick={() => { void navigator.clipboard?.writeText(room.code).then(() => toast("Código copiado: compártelo en tu chat")).catch(() => toast(`Código de la sala: ${room.code}`)); }}
            className="text-[11px] font-extrabold tracking-[.2em] px-2.5 py-1.5 rounded-full bg-white/10 text-white hover:bg-white/15 transition" aria-label="Copiar código">
            {room.code} <Icon name="copy" size={12} className="inline" />
          </button>
        )}
        <button onClick={() => setPanel("people")} className="p-2 rounded-full hover:bg-white/10 text-white relative" aria-label="Personas en la sala">
          <Icon name="users" size={19} />
          {members.length > 1 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white grid place-items-center bg-[var(--accent)]">{members.length}</span>}
        </button>
        <button onClick={() => (voice.micOn ? voice.leave() : voice.join())} aria-label={voice.micOn ? "Desactivar mi voz" : "Activar mi voz"}
          className={`p-2 rounded-full transition ${voice.micOn ? "text-white bg-[var(--accent)]" : "text-white/70 hover:bg-white/10"}`}>
          <Icon name={voice.micOn && !voice.mutedMe ? "mic" : "micOff"} size={19} />
        </button>
        {voice.micOn && (
          <button onClick={voice.toggleMute} aria-label={voice.mutedMe ? "Quitar silencio" : "Silenciarme"}
            className="p-2 rounded-full bg-white/10 text-white hover:bg-white/15 transition">
            <Icon name={voice.mutedMe ? "micOff" : "volume"} size={16} />
          </button>
        )}
      </header>

      {/* Video sincronizado */}
      <SyncStage roomId={roomId} room={room} canControl={canControl} onAdvance={advance} voicePeers={voice.peers} />

      {/* Chat + reacciones */}
      <div className="flex-1 min-h-0 flex flex-col border-t border-white/10">
        <div ref={chatBoxRef} className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-1.5">
          {chat.length === 0 && (
            <p className="text-[11px] text-white/40 text-center py-3">Sé el primero en comentar la función</p>
          )}
          {chat.map((m) => (
            <div key={m.id} className="flex items-start gap-1.5 text-[12px] leading-snug">
              <span className="font-bold shrink-0" style={{ color: (m.grad ?? DEFAULT_GRAD)[0] }}>{m.name}</span>
              <span className={`break-words min-w-0 ${m.kind === "react" ? "text-lg leading-none" : "text-white/90"}`}>{m.text}</span>
            </div>
          ))}
        </div>
        <div className="shrink-0 px-3 pb-2">
          <div className="flex gap-1.5 mb-2 overflow-x-auto no-scrollbar">
            {REACTIONS.map((e) => (
              <button key={e} onClick={() => react(e)} className="text-xl px-2 py-1 rounded-full hover:bg-white/10 active:scale-90 transition">{e}</button>
            ))}
          </div>
          <ChatComposer roomId={roomId} me={me} authOk={!!authUid} />
        </div>
      </div>

      {/* Reacciones flotantes */}
      {floaters.map((f) => (
        <span key={f.id} className="pointer-events-none fixed bottom-32 z-[150] text-4xl select-none"
          style={{ left: `${f.left}%`, animation: "cine-float 2.6s ease-out forwards" }}>{f.emoji}</span>
      ))}

      {/* Panel: cola de videos */}
      {panel === "queue" && room && (
        <QueuePanel roomId={roomId} room={room} canControl={canControl} me={me} authOk={!!authUid} onClose={() => setPanel(null)} toast={toast} />
      )}
      {/* Panel: personas */}
      {panel === "people" && (
        <PeoplePanel members={members} room={room} voicePeers={voice.peers} onClose={() => setPanel(null)} roomId={roomId} />
      )}

      {/* Audio de los amigos con micrófono abierto */}
      {voice.micOn && <CineRemoteAudios peers={voice.peers} streams={voice.streams} />}
    </div>
  );
}

// ============ Escenario sincronizado (video embebido o archivo) ============
function SyncStage({ roomId, room, canControl, onAdvance, voicePeers }: {
  roomId: string; room: CineRoomInfo | null; canControl: boolean; onAdvance: () => void; voicePeers: string[];
}) {
  const { toast } = useStore();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const roomRef = useRef<CineRoomInfo | null>(null);
  roomRef.current = room;
  const canRef = useRef(canControl);
  canRef.current = canControl;
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [muted, setMuted] = useState(true);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const draggingRef = useRef(false);
  const advanceRef = useRef(onAdvance);
  advanceRef.current = onAdvance;

  const video = room ? (room.queue[room.current] ?? null) : null;
  const kind = video?.kind ?? null;
  const vkey = video?.key ?? "none";
  const kindRef = useRef(kind);
  kindRef.current = kind;

  // Posición objetivo según el anfitrión (pos escrita hace posAt ms)
  const targetOf = () => {
    const r = roomRef.current;
    if (!r) return 0;
    return r.playing ? r.pos + Math.max(0, Date.now() - r.posAt) / 1000 : r.pos;
  };

  // ---- Construir el reproductor al cambiar de video ----
  useEffect(() => {
    setReady(false); setBlocked(false); setCur(0); setDur(0);
    if (kind === "youtube") {
      let dead = false;
      loadYT().then((YT) => {
        if (dead || !mountRef.current) return;
        mountRef.current.innerHTML = "";
        const el = document.createElement("div");
        mountRef.current.appendChild(el);
        playerRef.current = new YT.Player(el, {
          videoId: video?.videoId,
          playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, mute: 1, fs: 0 },
          events: {
            onReady: (e: any) => {
              setReady(true);
              try {
                e.target.mute();
                const t = targetOf();
                if (t > 1) e.target.seekTo(t, true);
                if (roomRef.current?.playing) e.target.playVideo();
              } catch { /* */ }
            },
            onStateChange: (e: any) => {
              const st = e.data;
              if (st === 0) { if (canRef.current) advanceRef.current(); return; }
              // Quien controla escribe el estado REAL (incluye pausas/avances del anfitrión)
              if (canRef.current && (st === 1 || st === 2)) {
                try {
                  void cineUpdateRoom(roomId, { playing: st === 1, pos: e.target.getCurrentTime?.() ?? 0, posAt: Date.now() });
                } catch { /* */ }
              }
              if (st === 1) setBlocked(false);
            },
            onError: () => { toast("No se pudo reproducir este video; prueba otro enlace"); },
          },
        });
      }).catch(() => { });
      return () => { dead = true; try { playerRef.current?.destroy?.(); } catch { /* */ } playerRef.current = null; };
    }
    playerRef.current = null;
    if (mountRef.current) mountRef.current.innerHTML = "";
    return () => { /* */ };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vkey, kind]);

  // ---- Latido del anfitrión: escribe la posición cada 3 s ----
  useEffect(() => {
    if (!canControl) return;
    const t = window.setInterval(() => {
      if (!roomRef.current?.playing) return;
      const pos = readTime();
      if (pos == null) return;
      void cineUpdateRoom(roomId, { pos, posAt: Date.now() }).catch(() => { });
    }, 3000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canControl, roomId, kind, ready]);

  // ---- Seguidores: igualar el video al anfitrión ----
  useEffect(() => {
    if (canControl) return;
    const sync = () => {
      const r = roomRef.current;
      if (!r) return;
      const target = targetOf();
      if (kindRef.current === "youtube") {
        const p = playerRef.current;
        if (!p?.getPlayerState) return;
        let st = -1; try { st = p.getPlayerState(); } catch { return; }
        if (r.playing && st !== 1 && st !== 3) {
          try { p.playVideo(); } catch { /* */ }
          window.setTimeout(() => { try { const s2 = p.getPlayerState(); if (s2 !== 1 && s2 !== 3) setBlocked(true); } catch { /* */ } }, 900);
        }
        if (!r.playing && st === 1) { try { p.pauseVideo(); } catch { /* */ } }
        if (r.playing && st === 1) {
          const t = p.getCurrentTime?.() ?? 0;
          if (Math.abs(t - target) > 2.4) { try { p.seekTo(target, true); } catch { /* */ } }
        }
      } else if (kindRef.current === "file") {
        const v = videoRef.current;
        if (!v) return;
        if (r.playing && v.paused) { v.play().then(() => setBlocked(false)).catch(() => setBlocked(true)); }
        if (!r.playing && !v.paused) v.pause();
        if (r.playing && !v.paused && Math.abs(v.currentTime - target) > 2.4) v.currentTime = target;
      }
    };
    sync();
    const t = window.setInterval(sync, 1300);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canControl, kind, vkey]);

  const readTime = (): number | null => {
    if (kind === "youtube") { try { return playerRef.current?.getCurrentTime?.() ?? null; } catch { return null; } }
    if (kind === "file") return videoRef.current ? videoRef.current.currentTime : null;
    return null;
  };

  // Mostrar barra de progreso
  useEffect(() => {
    if (!ready) return;
    const t = window.setInterval(() => {
      if (draggingRef.current) return;
      const time = readTime();
      if (time != null) setCur(time);
      if (kind === "youtube") { try { const d = playerRef.current?.getDuration?.() ?? 0; if (d) setDur(d); } catch { /* */ } }
      else if (kind === "file") { const d = videoRef.current?.duration ?? 0; if (d && isFinite(d)) setDur(d); }
    }, 800);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, kind]);

  const seekTo = (val: number) => {
    if (kind === "youtube") { try { playerRef.current?.seekTo?.(val, true); } catch { /* */ } }
    else if (videoRef.current) videoRef.current.currentTime = val;
    setCur(val);
    void cineUpdateRoom(roomId, { pos: val, posAt: Date.now() }).catch(() => { });
  };

  const togglePlay = () => {
    const pos = readTime() ?? 0;
    const nowPlaying = !(roomRef.current?.playing ?? false);
    void cineUpdateRoom(roomId, { playing: nowPlaying, pos, posAt: Date.now() }).catch(() => { });
    if (nowPlaying && kind === "file") { try { videoRef.current?.play?.(); } catch { /* */ } }
    if (!nowPlaying && kind === "file") { try { videoRef.current?.pause?.(); } catch { /* */ } }
    if (nowPlaying && kind === "youtube") { try { playerRef.current?.playVideo?.(); } catch { /* */ } }
    if (!nowPlaying && kind === "youtube") { try { playerRef.current?.pauseVideo?.(); } catch { /* */ } }
  };

  const skip = (dir: 1 | -1) => {
    const r = roomRef.current;
    if (!r || r.queue.length === 0) return;
    const n = Math.min(r.queue.length - 1, Math.max(0, r.current + dir));
    void cineUpdateRoom(roomId, { current: n, playing: true, pos: 0, posAt: Date.now() }).catch(() => { });
  };

  const unmute = () => {
    if (kind === "youtube") { try { playerRef.current?.unMute?.(); playerRef.current?.setVolume?.(100); } catch { /* */ } }
    else if (videoRef.current) videoRef.current.muted = false;
    setMuted(false);
  };

  return (
    <div className="shrink-0">
      <div className="relative bg-black grid place-items-center" style={{ aspectRatio: "16 / 9", maxHeight: "46dvh" }}>
        {/* Montaje de YouTube */}
        <div className="w-full h-full">
          <div ref={mountRef} className="w-full h-full [&_iframe]:w-full [&_iframe]:h-full [&>div]:w-full [&>div]:h-full" />
        </div>
        {/* Video directo (.mp4) */}
        {kind === "file" && (
          <video ref={videoRef} key={vkey} src={video?.url} playsInline muted
            onLoadedMetadata={() => { setReady(true); try { const v = videoRef.current; if (v) { v.currentTime = targetOf(); if (roomRef.current?.playing) v.play().catch(() => setBlocked(true)); } } catch { /* */ } }}
            onEnded={() => { if (canRef.current) advanceRef.current(); }}
            className="absolute inset-0 w-full h-full object-contain bg-black" />
        )}

        {!room && (
          <div className="absolute inset-0 grid place-items-center bg-black">
            <div className="text-center">
              <div className="w-9 h-9 rounded-full border-2 border-white/20 border-t-white/80 animate-spin mx-auto" />
              <p className="text-sm text-white/70 mt-4">Conectando con la sala…</p>
            </div>
          </div>
        )}

        {!kind && room && (
          <div className="absolute inset-0 grid place-items-center text-center px-6">
            <div>
              <Icon name="film" size={34} className="text-white/25 mx-auto" />
              <p className="text-sm text-white/55 mt-2">La cola está vacía</p>
              <p className="text-[11px] text-white/35 mt-1">Agrega un video desde la cola (botón de abajo)</p>
            </div>
          </div>
        )}

        {/* Autoplay bloqueado: pedimos un toque */}
        {blocked && kind && (
          <button onClick={() => {
            setBlocked(false);
            if (kind === "youtube") { try { playerRef.current?.playVideo?.(); } catch { /* */ } }
            else { try { videoRef.current?.play?.(); } catch { /* */ } }
          }} className="absolute inset-0 grid place-items-center bg-black/60">
            <span className="grad text-white font-bold rounded-2xl px-6 py-3.5 text-sm shadow-xl">Toca para ver la película</span>
          </button>
        )}

        {/* Chip de título */}
        {video && (
          <div className="absolute bottom-2 left-2 right-2 flex items-end gap-2 pointer-events-none">
            <span className="bg-black/55 backdrop-blur text-white text-[11px] font-semibold rounded-xl px-2.5 py-1.5 truncate max-w-[70%]">{video.title}</span>
            {voicePeers.length > 0 && (
              <span className="ml-auto bg-black/55 backdrop-blur text-white/80 text-[10px] font-bold rounded-xl px-2 py-1.5">{voicePeers.length + 1} con voz</span>
            )}
          </div>
        )}
      </div>

      {/* Sonido */}
      {kind && muted && ready && (
        <button onClick={unmute} className="mx-auto -mt-9 relative z-10 flex items-center gap-2 grad text-white text-xs font-bold rounded-full px-4 py-2.5 shadow-lg">
          <Icon name="volume" size={15} /> Tocar para activar el sonido
        </button>
      )}
      {kind && !muted && (
        <div className="mx-auto -mt-8 relative z-10 flex">
          <button onClick={() => { if (kind === "youtube") { try { playerRef.current?.mute?.(); } catch { /* */ } } else if (videoRef.current) videoRef.current.muted = true; setMuted(true); }}
            className="bg-black/60 backdrop-blur text-white/80 text-[11px] font-bold rounded-full px-3 py-2 border border-white/10" aria-label="Silenciar">
            Silenciar
          </button>
        </div>
      )}

      {/* Controles de reproducción */}
      {kind && (
        <div className="px-3 py-2.5 flex items-center gap-2 border-t border-white/10">
          {canControl && (
            <>
              <button onClick={() => skip(-1)} className="p-2.5 rounded-full bg-white/8 text-white/80 hover:bg-white/15 transition disabled:opacity-40" disabled={(room?.queue.length ?? 0) < 2} aria-label="Anterior"><Icon name="left" size={16} /></button>
              <button onClick={togglePlay} className="w-11 h-11 rounded-full grad text-white grid place-items-center shadow-lg active:scale-95 transition" aria-label={room?.playing ? "Pausar" : "Reproducir"}>
                {room?.playing ? <span className="flex gap-[3px]"><span className="w-[4px] h-4 bg-white rounded-sm" /><span className="w-[4px] h-4 bg-white rounded-sm" /></span> : <Icon name="play" size={18} className="ml-0.5" />}
              </button>
              <button onClick={() => skip(1)} className="p-2.5 rounded-full bg-white/8 text-white/80 hover:bg-white/15 transition disabled:opacity-40" disabled={(room?.queue.length ?? 0) < 2} aria-label="Siguiente"><Icon name="right" size={16} /></button>
            </>
          )}
          <span className="text-[10px] text-white/50 font-semibold tabular-nums shrink-0">{fmtClock(cur)}</span>
          <input type="range" min={0} max={Math.max(1, Math.floor(dur || 1))} value={Math.floor(cur)}
            disabled={!canControl || !ready}
            onPointerDown={() => { draggingRef.current = true; }}
            onChange={(e) => setCur(Number(e.target.value))}
            onPointerUp={(e) => { draggingRef.current = false; if (canControl) seekTo(Number((e.target as HTMLInputElement).value)); }}
            onTouchEnd={(e) => { draggingRef.current = false; if (canControl) seekTo(Number((e.target as HTMLInputElement).value)); }}
            onKeyUp={(e) => { if (canControl) seekTo(Number((e.target as HTMLInputElement).value)); }}
            className="flex-1 min-w-0 accent-[var(--accent)]" aria-label="Barra de progreso" />
          <span className="text-[10px] text-white/50 font-semibold tabular-nums shrink-0">{fmtClock(dur)}</span>
          {!canControl && <span className="text-[9px] text-white/40 shrink-0">{room?.sharedControl ? "" : "el anfitrión controla"}</span>}
        </div>
      )}
    </div>
  );
}

// ============ Compositor de chat ============
function ChatComposer({ roomId, me, authOk }: { roomId: string; me: { uid: string; name: string; grad: [string, string] }; authOk: boolean }) {
  const [text, setText] = useState("");
  const send = async () => {
    const t = text.trim();
    if (!t || !authOk) return;
    setText("");
    try { await cineSendChat(roomId, { uid: me.uid, name: me.name, grad: me.grad, text: t, kind: "msg" }); } catch { /* */ }
  };
  if (!authOk) return <p className="text-[11px] text-white/50 text-center py-1">Entra con tu cuenta para comentar</p>;
  return (
    <div className="flex items-center gap-2">
      <input value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
        placeholder="Comenta la función…" maxLength={200}
        className="flex-1 min-w-0 bg-white/8 border border-white/15 rounded-full px-4 py-2.5 text-[13px] text-white placeholder:text-white/40 outline-none focus:border-white/40" />
      <button onClick={() => void send()} aria-label="Enviar"
        className={`w-10 h-10 rounded-full grid place-items-center shrink-0 text-white transition ${text.trim() ? "grad" : "bg-white/10"}`}>
        <Icon name="send" size={16} />
      </button>
    </div>
  );
}

// ============ Panel: cola de videos ============
function QueuePanel({ roomId, room, canControl, me, authOk, onClose, toast }: {
  roomId: string; room: CineRoomInfo; canControl: boolean;
  me: { uid: string; name: string; grad: [string, string] }; authOk: boolean;
  onClose: () => void; toast: (m: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const parsed = url.trim() ? parseVideoUrl(url) : null;
  const add = async () => {
    const u = url.trim();
    const v = parseVideoUrl(u);
    if (!v) { toast("Link no válido: usa YouTube o un .mp4"); return; }
    if (!authOk || adding) { if (!authOk) toast("Entra con tu cuenta"); return; }
    setAdding(true);
    try {
      const title = await fetchTitle(u, v.kind === "youtube" ? "Video de YouTube" : "Video");
      await cineQueueAdd(roomId, {
        key: videoKey(), kind: v.kind, videoId: v.videoId, url: u, title,
        addedBy: me.uid, addedByName: me.name.slice(0, 40),
      });
      setUrl("");
      toast("Video agregado a la cola");
    } catch { toast("No se pudo agregar; revisa tu conexión"); }
    setAdding(false);
  };
  return (
    <div className="absolute inset-0 z-20 bg-black/60" onClick={onClose}>
      <div className="absolute bottom-0 left-0 right-0 max-h-[72%] bg-[#0d0d16] border-t border-white/15 rounded-t-[28px] p-4 pb-[max(env(safe-area-inset-bottom),16px)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-3" />
        <p className="font-bold text-white text-sm mb-3">Cola de videos ({room.queue.length})</p>
        <div className="space-y-2 mb-4">
          {room.queue.map((v, i) => (
            <div key={v.key} className={`flex items-center gap-2.5 rounded-2xl p-2 border ${i === room.current ? "border-[var(--accent)] bg-white/8" : "border-white/10 bg-white/4"}`}>
              <span className="w-20 h-12 rounded-lg overflow-hidden bg-white/10 grid place-items-center shrink-0">
                {thumbOf(v) ? <img src={thumbOf(v)!} alt="" className="w-full h-full object-cover" /> : <Icon name="film" size={16} className="text-white/40" />}
              </span>
              <button onClick={() => { if (canControl) { void cineUpdateRoom(roomId, { current: i, playing: true, pos: 0, posAt: Date.now() }).catch(() => { }); onClose(); } }}
                className="min-w-0 flex-1 text-left" disabled={!canControl}>
                <p className="text-[12px] font-bold text-white truncate">{v.title}</p>
                <p className="text-[10px] text-white/45 truncate">la agregó {v.addedByName}{i === room.current ? " · sonando" : ""}</p>
              </button>
              {canControl && room.queue.length > 1 && (
                <button onClick={() => void cineQueueRemove(roomId, v.key).catch(() => { })} className="p-2 text-white/50 hover:text-red-400" aria-label="Quitar de la cola"><Icon name="trash" size={16} /></button>
              )}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link de YouTube o .mp4" inputMode="url" autoCapitalize="off" spellCheck={false}
            className="flex-1 min-w-0 bg-white/8 border border-white/15 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/40" />
          <button onClick={() => void add()} disabled={!parsed || adding} className="grad text-white font-bold rounded-2xl px-4 text-sm disabled:opacity-50">{adding ? "…" : "Agregar"}</button>
        </div>
      </div>
    </div>
  );
}

// ============ Panel: personas conectadas ============
function PeoplePanel({ members, room, voicePeers, onClose, roomId }: {
  members: CineMember[]; room: CineRoomInfo | null; voicePeers: string[]; onClose: () => void; roomId: string;
}) {
  const { authUid } = useStore();
  const isHost = !!room && room.hostUid === authUid;
  return (
    <div className="absolute inset-0 z-20 bg-black/60" onClick={onClose}>
      <div className="absolute bottom-0 left-0 right-0 max-h-[72%] bg-[#0d0d16] border-t border-white/15 rounded-t-[28px] p-4 pb-[max(env(safe-area-inset-bottom),16px)] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-3" />
        <p className="font-bold text-white text-sm mb-3">En la sala ({members.length})</p>
        <div className="space-y-1.5">
          {members.map((m) => (
            <div key={m.uid} className="flex items-center gap-3 rounded-2xl p-2">
              <Avatar name={m.name} grad={m.grad ?? DEFAULT_GRAD} photo={m.photo} size={36} />
              <p className="text-[13px] font-semibold text-white truncate">{m.name}</p>
              {room && m.uid === room.hostUid && <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full text-white" style={{ background: "linear-gradient(90deg,#f59e0b,#ec4899)" }}>ANFITRIÓN</span>}
              {voicePeers.includes(m.uid) && <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-white/15 text-white/80">CON VOZ</span>}
            </div>
          ))}
        </div>
        {isHost && room && (
          <button onClick={() => { void cineUpdateRoom(roomId, { sharedControl: !room.sharedControl }).catch(() => { }); }}
            className="w-full mt-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-3 text-left hover:bg-white/10 transition">
            <Icon name={room.sharedControl ? "check" : "x"} size={18} className={room.sharedControl ? "text-emerald-400" : "text-white/50"} />
            <span className="min-w-0">
              <span className="block text-[12px] font-bold text-white">Control compartido</span>
              <span className="block text-[10px] text-white/50">{room.sharedControl ? "Todos pueden pausar y mover el video" : "Solo tú controlas el video"}</span>
            </span>
            <span className={`ml-auto w-11 h-6 rounded-full relative transition shrink-0 ${room.sharedControl ? "bg-[var(--accent)]" : "bg-white/15"}`}>
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${room.sharedControl ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        )}
        <p className="text-[10px] text-white/40 mt-3">Toca el micrófono arriba para abrir tu voz. La voz funciona entre pocos conectados (hasta 8).</p>
      </div>
    </div>
  );
}

// ============================================================
// VOZ EN LA SALA (WebRTC malla, señalización por Firestore)
// Cada par (A→B) negocia en el slot de B; A inicia si su uid es menor.
// ============================================================
function useVoiceMesh(roomId: string, myUid: string | null, onFail: () => void) {
  const [micOn, setMicOn] = useState(false);
  const [mutedMe, setMutedMe] = useState(false);
  const [peers, setPeers] = useState<string[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const streamsRef = useRef<Map<string, MediaStream>>(new Map());
  const iceSeenRef = useRef<Map<string, number>>(new Map());
  const ansSeenRef = useRef<Map<string, string>>(new Map());
  const stoppedRef = useRef(true);
  const myUidRef = useRef(myUid);
  myUidRef.current = myUid;
  const roomIdRef = useRef(roomId);
  roomIdRef.current = roomId;
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const refreshPeers = () => setPeers(Array.from(pcsRef.current.keys()));

  const closePeer = useCallback((uid: string) => {
    try { pcsRef.current.get(uid)?.close(); } catch { /* */ }
    pcsRef.current.delete(uid);
    streamsRef.current.delete(uid);
    iceSeenRef.current.delete(uid);
    ansSeenRef.current.delete(uid);
    refreshPeers();
  }, []);

  const attach = useCallback((pc: RTCPeerConnection, other: string, initiator: boolean) => {
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        // Los candidatos del iniciador viven en el slot del otro; los del
        // receptor, en su propio slot. La clave siempre es el uid emisor.
        const slot = initiator ? other : (myUidRef.current ?? other);
        void cineVoiceIce(roomIdRef.current, slot, myUidRef.current ?? "", e.candidate.toJSON());
      }
    };
    pc.ontrack = (e) => {
      const st = e.streams[0] ?? new MediaStream([e.track]);
      streamsRef.current.set(other, st);
      refreshPeers();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed" || pc.connectionState === "disconnected") closePeer(other);
    };
  }, [closePeer]);

  const makeOffer = useCallback(async (other: string) => {
    const me = myUidRef.current;
    if (!me || !streamRef.current || pcsRef.current.size > MAX_VOICE_PEERS || pcsRef.current.has(other)) return;
    try {
      const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
      pcsRef.current.set(other, pc);
      attach(pc, other, true);
      streamRef.current.getTracks().forEach((t) => { try { pc.addTrack(t, streamRef.current!); } catch { /* */ } });
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: false });
      await pc.setLocalDescription(offer);
      await cineVoiceOffer(roomIdRef.current, other, me, { type: String(offer.type), sdp: String(offer.sdp) });
    } catch { closePeer(other); }
  }, [attach, closePeer]);

  const makeAnswer = useCallback(async (other: string, offer: { type: string; sdp: string }) => {
    const me = myUidRef.current;
    if (!me || pcsRef.current.size > MAX_VOICE_PEERS || pcsRef.current.has(other)) return;
    try {
      const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
      pcsRef.current.set(other, pc);
      attach(pc, other, false);
      streamRef.current?.getTracks().forEach((t) => { try { pc.addTrack(t, streamRef.current!); } catch { /* */ } });
      await pc.setRemoteDescription(new RTCSessionDescription(offer as RTCSessionDescriptionInit));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await cineVoiceAnswer(roomIdRef.current, me, other, { type: String(answer.type), sdp: String(answer.sdp) });
    } catch { closePeer(other); }
  }, [attach, closePeer]);

  // Activar micrófono y entrar a la malla
  const join = useCallback(async () => {
    if (!myUidRef.current || streamRef.current) return;
    stoppedRef.current = false;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
      streamRef.current = st;
      await cineVoiceEnsure(roomIdRef.current, myUidRef.current);
      setMicOn(true);
    } catch {
      stoppedRef.current = true;
      onFailRef.current();
    }
  }, []);

  const leave = useCallback(() => {
    stoppedRef.current = true;
    const me = myUidRef.current;
    streamRef.current?.getTracks().forEach((t) => { try { t.stop(); } catch { /* */ } });
    streamRef.current = null;
    for (const uid of Array.from(pcsRef.current.keys())) closePeer(uid);
    setMicOn(false);
    setMutedMe(false);
    if (me) void cineVoiceLeave(roomIdRef.current, me);
  }, [closePeer]);

  const toggleMute = useCallback(() => {
    const st = streamRef.current;
    if (!st) return;
    const next = !mutedMe;
    st.getAudioTracks().forEach((t) => { try { t.enabled = !next; } catch { /* */ } });
    setMutedMe(next);
  }, [mutedMe]);

  // Salir al desmontar
  useEffect(() => () => { leave(); }, [leave]);

  // Observar la señalización mientras el micrófono está abierto
  useEffect(() => {
    if (!micOn || !myUid) return;
    const unsub = subscribeCineVoice(roomId, (slots) => {
      if (stoppedRef.current) return;
      const me = myUidRef.current!;
      // Pares que se fueron
      for (const uid of Array.from(pcsRef.current.keys())) {
        if (!slots[uid]) closePeer(uid);
      }
      const others = Object.keys(slots).filter((u) => u !== me).slice(0, MAX_VOICE_PEERS);
      for (const other of others) {
        const initiator = me < other;
        if (initiator) {
          if (!pcsRef.current.has(other)) { void makeOffer(other); continue; }
          const pc = pcsRef.current.get(other)!;
          const ans = slots[other]?.answers?.[me];
          if (ans?.sdp && ansSeenRef.current.get(other) !== ans.sdp && pc.signalingState === "have-local-offer") {
            ansSeenRef.current.set(other, ans.sdp);
            void pc.setRemoteDescription(new RTCSessionDescription(ans)).catch(() => { });
          }
          // Candidatos del otro (llegan antes o después de la respuesta)
          if (pc.remoteDescription) {
            const ices: any[] = slots[other]?.ice?.[me] ?? [];
            const done = iceSeenRef.current.get(other) ?? 0;
            for (let i = done; i < ices.length; i++) { try { void pc.addIceCandidate(ices[i]); } catch { /* */ } }
            iceSeenRef.current.set(other, ices.length);
          }
        } else {
          const offer = slots[me]?.offers?.[other];
          if (offer?.sdp && !pcsRef.current.has(other)) { void makeAnswer(other, offer); continue; }
          const pc = pcsRef.current.get(other);
          if (pc && pc.remoteDescription) {
            const ices: any[] = slots[me]?.ice?.[other] ?? [];
            const done = iceSeenRef.current.get(other) ?? 0;
            for (let i = done; i < ices.length; i++) { try { void pc.addIceCandidate(ices[i]); } catch { /* */ } }
            iceSeenRef.current.set(other, ices.length);
          }
        }
      }
    });
    return () => { try { unsub(); } catch { /* */ } };
  }, [micOn, myUid, roomId, closePeer, makeOffer, makeAnswer]);

  return { micOn, mutedMe, peers, streams: streamsRef.current, join, leave, toggleMute };
}

// Audio remoto (se monta dentro del overlay de la sala)
export function CineRemoteAudios({ peers, streams }: { peers: string[]; streams: Map<string, MediaStream> }) {
  return (
    <>
      {peers.map((uid) => (
        <audio key={uid} autoPlay ref={(el) => { if (el) { const st = streams.get(uid); if (st && el.srcObject !== st) el.srcObject = st; } }} />
      ))}
    </>
  );
}
