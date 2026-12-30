// ============================================================
// MENÚ "+" · CREAR CON IA · EDITOR DE VIDEO (editor de video propio de Hey U!)
//
//  • PlusSheet: botón central "+" con 4 acciones.
//  • Ir en vivo: elige tu canal y transmite con cámara real.
//  • Crear con IA: se desbloquea al nivel 25 de donador; propone
//    stickers que el administrador aprueba y publica.
//  • VideoEditor: recorta clips, los ordena, les pone texto,
//    música libre de la biblioteca y exporta el video final.
// ============================================================
"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { PrimaryButton } from "./ui";
import { LiveOverlay } from "./live";
import { startLiveCloud } from "./cloud";
import { submitStickerDraft, subscribeMusic, type MusicTrack, DONOR_COINS_PER_LEVEL, isEmailAdmin } from "./cloud";
import { useMyGold, donorLevelOf } from "./gifts";
import { uploadRecordedBlob } from "./storage";
import { publishPostCloud } from "./cloud";
import { StudioIA } from "./studio-ia";
import { CineSheet } from "./cine";
import { JobSheet } from "./job";
import { OrexSheet } from "./orex";
import { DiscoverModal } from "./discover";
import { ShaamSheet } from "./shaam";

// ============ Menú "+" (Crear: publicar, transmitir, IA y más) ============
export function PlusSheet({ onClose }: { onClose: () => void }) {
  const { setTab, openChannel, authUid, s } = useStore();
  const gold = useMyGold();
  const level = donorLevelOf(gold?.giftsSentCoins ?? 0);
  const [livePick, setLivePick] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [cineOpen, setCineOpen] = useState(false);
  const [jobOpen, setJobOpen] = useState(false);
  const [orexOpen, setOrexOpen] = useState(false);
  const [flintOpen, setFlintOpen] = useState(false);
  const [shaamOpen, setShaamOpen] = useState(false);

  const goFeedCompose = () => {
    setTab("feed");
    onClose();
    window.setTimeout(() => window.dispatchEvent(new Event("heyu-compose")), 80);
  };

  return (
    <div className="fixed inset-0 z-[120] flex flex-col justify-end bg-black/60" onClick={onClose}>
      <div className="bg-[var(--bg)] border-t border-line rounded-t-[32px] p-5 pb-[max(env(safe-area-inset-bottom),20px)] max-w-[560px] w-full mx-auto max-h-[88dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-4" />
        <p className="font-extrabold text-lg text-center mb-1">Crear</p>
        <p className="text-[11px] text-dim text-center mb-4">¿Qué vas a publicar hoy?</p>

        <div className="grid grid-cols-2 gap-3">
          <button onClick={goFeedCompose} className="rounded-3xl border border-line bg-surface p-5 text-center hover:bg-white/5 active:scale-95 transition">
            <span className="w-11 h-11 rounded-2xl grad grid place-items-center text-white mx-auto"><Icon name="camera" size={20} /></span>
            <p className="font-bold text-sm mt-2.5">Publicar</p>
            <p className="text-[10px] text-dim">en Blynk</p>
          </button>
          <button onClick={() => { setLivePick(true); }} className="rounded-3xl border border-line bg-surface p-5 text-center hover:bg-white/5 active:scale-95 transition">
            <span className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 grid place-items-center mx-auto"><Icon name="radio" size={20} /></span>
            <p className="font-bold text-sm mt-2.5">Ir en vivo</p>
            <p className="text-[10px] text-dim">transmite a tu canal</p>
          </button>
          <button onClick={() => { setAiOpen(true); }} className="rounded-3xl border border-line bg-surface p-5 text-center hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 grid place-items-center mx-auto"><Icon name="sparkle" size={20} /></span>
            <p className="font-bold text-sm mt-2.5">Crear con IA</p>
            <p className="text-[10px] text-dim">{level >= 25 ? "haz tus stickers" : `nivel ${level}/25 de donador`}</p>
            {level < 25 && <span className="absolute top-3 right-3 text-[14px]">🔒</span>}
          </button>
          <button onClick={() => { setEditorOpen(true); }} className="rounded-3xl border border-line bg-surface p-5 text-center hover:bg-white/5 active:scale-95 transition">
            <span className="w-11 h-11 rounded-2xl bg-cyan-500/15 text-cyan-400 grid place-items-center mx-auto"><Icon name="film" size={20} /></span>
            <p className="font-bold text-sm mt-2.5">Crear video</p>
            <p className="text-[10px] text-dim">editor con música</p>
          </button>

          {/* FLUX STUDIO: imágenes con inteligencia artificial, función original de Hey U! */}
          <button onClick={() => setStudioOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-fuchsia-500/15 text-fuchsia-400 grid place-items-center shrink-0"><Icon name="sparkle" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">Flux Studio</p>
              <p className="text-[10px] text-dim">crea imágenes con IA y publícalas · 3 gratis</p>
            </span>
          </button>

          {/* SHAAMVIEW: crea tus animes, historias y mangas con IA, función original de Hey U! */}
          <button onClick={() => setShaamOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-orange-500/15 text-orange-400 grid place-items-center shrink-0"><Icon name="zap" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">ShaamView · Crea tu anime</p>
              <p className="text-[10px] text-dim">animes, historias y mangas con personajes, poderes y más · 3 gratis al día</p>
            </span>
            <span className="ml-auto text-[10px] font-bold text-orange-400">Nuevo</span>
          </button>

          {/* ZWISH: ver películas/videos juntos y sincronizados, función original de Hey U! */}
          <button onClick={() => setCineOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-red-500/15 text-red-400 grid place-items-center shrink-0"><Icon name="play" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">Zwish · Ver en grupo</p>
              <p className="text-[10px] text-dim">películas sincronizadas con voz, chat y reacciones</p>
            </span>
          </button>

          {/* OREX: videos verticales creados con inteligencia artificial */}
          <button onClick={() => setOrexOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-400 grid place-items-center shrink-0"><Icon name="film" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">Orex · Video con IA</p>
              <p className="text-[10px] text-dim">escribe una idea y la IA monta un video vertical con música</p>
            </span>
            <span className="ml-auto text-[10px] font-bold text-indigo-400">Nuevo</span>
          </button>

          {/* JOB: la inteligencia artificial personal de Hey U! */}
          <button onClick={() => setJobOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0"><Icon name="chat" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">Job · Tu IA personal</p>
              <p className="text-[10px] text-dim">ideas, textos, guiones y consejos al instante</p>
            </span>
            <span className="ml-auto text-[10px] font-bold text-emerald-400">Nuevo</span>
          </button>

          {/* FLINT: conocer gente nueva con tarjetas y likes recíprocos */}
          <button onClick={() => setFlintOpen(true)}
            className="col-span-2 rounded-3xl border border-line bg-surface p-4 flex items-center gap-4 hover:bg-white/5 active:scale-95 transition relative">
            <span className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 grid place-items-center shrink-0"><Icon name="users" size={20} /></span>
            <span className="text-left">
              <p className="font-bold text-sm">Flint · Conocer gente</p>
              <p className="text-[10px] text-dim">tarjetas de personas: si se gustan mutuamente, chatean</p>
            </span>
          </button>

          {/* PANEL DE ADMINISTRADOR: visible solo para el dueño de Hey U! */}
          {isEmailAdmin(s.email) && (
            <button onClick={() => { onClose(); window.setTimeout(() => window.dispatchEvent(new Event("heyu-admin")), 60); }}
              className="col-span-2 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-center gap-4 hover:bg-amber-500/15 active:scale-95 transition">
              <span className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 grid place-items-center shrink-0"><Icon name="shield" size={20} /></span>
              <span className="text-left">
                <p className="font-bold text-sm text-amber-300">Panel de administrador</p>
                <p className="text-[10px] text-dim">usuarios, Gold Coins, moderación, ShaamView y más</p>
              </span>
            </button>
          )}
        </div>
      </div>

      {livePick && <LiveStart onClose={() => { setLivePick(false); onClose(); }} />}
      {aiOpen && <AICreator onClose={() => { setAiOpen(false); }} />}
      {editorOpen && <VideoEditor onClose={() => { setEditorOpen(false); onClose(); }} />}
      {studioOpen && <StudioIA onClose={() => setStudioOpen(false)} />}
      {shaamOpen && <ShaamSheet onClose={() => setShaamOpen(false)} />}
      {cineOpen && <CineSheet onClose={() => setCineOpen(false)} />}
      {jobOpen && <JobSheet onClose={() => setJobOpen(false)} />}
      {orexOpen && <OrexSheet onClose={() => setOrexOpen(false)} />}
      {flintOpen && <DiscoverModal onClose={() => setFlintOpen(false)} />}
    </div>
  );
}

// ============ Ir en vivo: elegir canal y transmitir ============
function LiveStart({ onClose }: { onClose: () => void }) {
  const { s, authUid, toast, setTab } = useStore();
  const myChannels = useMemo(() => s.channels.filter((c) => c.ownerId === authUid), [s.channels, authUid]);
  const [title, setTitle] = useState("¡Estoy en vivo! 🎥");
  const [channelId, setChannelId] = useState(myChannels[0]?.id ?? "");
  const [starting, setStarting] = useState(false);
  const [liveChannelId, setLiveChannelId] = useState<string | null>(null);

  const start = async () => {
    if (!channelId) { toast("Necesitas un canal propio para transmitir"); return; }
    setStarting(true);
    try {
      await startLiveCloud(channelId, authUid!, s.me.name || "Creador", title);
      setLiveChannelId(channelId);
    } catch {
      toast("No se pudo iniciar el directo");
      setStarting(false);
    }
  };

  if (liveChannelId) {
    return (
      <div className="fixed inset-0 z-[130] bg-black" onClick={(e) => e.stopPropagation()}>
        <LiveOverlay channelId={liveChannelId} onClose={onClose} />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[125] bg-black/70 flex items-end" onClick={onClose}>
      <div className="bg-[var(--bg)] border-t border-line rounded-t-[32px] p-5 pb-[max(env(safe-area-inset-bottom),20px)] max-w-[560px] w-full mx-auto" onClick={(e) => e.stopPropagation()}>
        <p className="font-extrabold text-lg text-center">Iniciar un directo</p>
        <p className="text-[11px] text-dim text-center mb-4">Transmites con tu cámara a todos los seguidores de tu canal.</p>
        {myChannels.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-dim">Aún no tienes un canal propio.</p>
            <button onClick={() => { setTab("channels"); onClose(); }} className="grad w-full text-white font-bold rounded-2xl py-3 mt-3 text-sm">Ir a crear mi canal</button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {myChannels.map((c) => (
                <button key={c.id} onClick={() => setChannelId(c.id)}
                  className={`whitespace-nowrap text-xs font-bold px-3.5 py-2.5 rounded-full border transition ${channelId === c.id ? "grad text-white border-transparent" : "border-line text-dim"}`}>
                  {c.name}
                </button>
              ))}
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título del directo"
              className="w-full bg-surface border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />
            <button onClick={start} disabled={starting} className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm disabled:opacity-60">
              {starting ? "Iniciando…" : "🔴 Empezar a transmitir"}
            </button>
            <p className="text-[10px] text-dim text-center">Pide permiso de cámara y micrófono cuando el navegador lo pregunte.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ============ Crear con IA (desbloqueo nivel 25 de donador) ============
const AI_EMOJIS = ["✏️", "👟", "🤍", "🍩", "🧽", "📚", "👓", "🎀", "🧢", "🧦", "💙", "📔", "🎈", "🔥", "⭐", "💎", "🚀", "👑"];
const AI_COLORS = ["#8b5cf6", "#ec4899", "#f97316", "#22c55e", "#22d3ee", "#3b82f6", "#f43f5e", "#eab308"];

export function AICreator({ onClose }: { onClose: () => void }) {
  const { toast, authUid } = useStore();
  const gold = useMyGold();
  const level = donorLevelOf(gold?.giftsSentCoins ?? 0);
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [emoji, setEmoji] = useState("⭐");
  const [color, setColor] = useState(AI_COLORS[0]);
  const [price, setPrice] = useState(3);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (!name.trim()) { toast("Ponle un nombre a tu sticker"); return; }
    setSending(true);
    try {
      await submitStickerDraft({ name: name.trim(), prompt: prompt.trim() || name.trim(), emoji, color, priceCoins: Math.max(1, Math.round(price)) });
      toast("¡Sticker enviado al administrador para su publicación!");
      onClose();
    } catch {
      toast("No se pudo enviar la propuesta");
    } finally {
      setSending(false);
    }
  };

  if (level < 25) {
    return (
      <div className="fixed inset-0 z-[125] bg-black/70 flex items-end" onClick={onClose}>
        <div className="bg-[var(--bg)] border-t border-line rounded-t-[32px] p-6 pb-[max(env(safe-area-inset-bottom),20px)] max-w-[560px] w-full mx-auto" onClick={(e) => e.stopPropagation()}>
          <div className="text-center">
            <span className="text-4xl">🔒</span>
            <p className="font-extrabold text-lg mt-2">Crear con IA</p>
            <p className="text-[12px] text-dim mt-1 leading-relaxed">
              Se desbloquea al llegar al <b className="text-ink">nivel 25 de donador</b> en los directos.
              Cada 100 Gold Coins regalados subes un nivel.
            </p>
            <div className="h-2 rounded-full bg-white/10 mt-4 overflow-hidden">
              <div className="h-full grad rounded-full" style={{ width: `${Math.min(100, (level / 25) * 100)}%` }} />
            </div>
            <p className="text-[11px] text-dim mt-2">Nivel {level} de 25 · te faltan {(25 - level) * DONOR_COINS_PER_LEVEL} coins por regalar</p>
            <button onClick={onClose} className="w-full border border-line rounded-2xl py-3 mt-5 text-sm font-bold">Entendido</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="left" size={20} /></button>
        <h1 className="font-bold">Crear sticker con IA</h1>
      </header>
      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-5 text-center">
          <span className="inline-grid place-items-center w-20 h-20 rounded-3xl text-4xl" style={{ background: color }}>{emoji}</span>
          <p className="font-bold mt-3">{name || "Mi sticker"}</p>
          <p className="text-[11px] text-dim">{price} 🪙 por regalo</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 space-y-3">
          <div>
            <label className="text-[11px] font-bold text-dim px-1">Nombre del sticker</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Corazón brillante"
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none mt-1" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-dim px-1">Describe cómo quieres que se vea (la IA lo usa para el diseño)</label>
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="Ej. un gato astronauta con lentes de sol, colores neón"
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none mt-1 resize-none" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-dim px-1">Símbolo</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {AI_EMOJIS.map((e2) => (
                <button key={e2} onClick={() => setEmoji(e2)} className={`w-10 h-10 rounded-2xl text-xl grid place-items-center border transition ${emoji === e2 ? "border-[var(--accent)] bg-white/10" : "border-line"}`}>{e2}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-dim px-1">Color de fondo</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {AI_COLORS.map((c2) => (
                <button key={c2} onClick={() => setColor(c2)} className={`w-9 h-9 rounded-full border-2 transition ${color === c2 ? "border-white" : "border-transparent"}`} style={{ background: c2 }} aria-label={c2} />
              ))}
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-dim px-1">Precio por regalo (Gold Coins)</label>
            <input value={price} onChange={(e) => setPrice(Number(e.target.value) || 1)} type="number" min={1}
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none mt-1" />
          </div>
        </div>
        <button onClick={submit} disabled={sending} className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm disabled:opacity-60">
          {sending ? "Enviando…" : "Enviar al administrador"}
        </button>
        <p className="text-[10px] text-dim text-center pb-4">El administrador revisa tu diseño y lo publica en el catálogo de regalos. Cada regalo que recibas suma a tus ganancias.</p>
      </div>
    </div>
  );
}

// ============ Editor de video (editor propio de Hey U!, MVP) ============
interface ClipItem {
  id: string;
  url: string;                 // blob: URL local
  kind: "video" | "image";
  duration: number;            // segundos (video) o 3 (imagen)
  trimStart: number;
  trimEnd: number;
  text: string;
}

export function VideoEditor({ onClose }: { onClose: () => void }) {
  const { toast, authUid, s, setTab } = useStore();
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [selected, setSelected] = useState(0);
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [musicList, setMusicList] = useState<MusicTrack[]>([]);
  const [musicPick, setMusicPick] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopFlags = useRef<{ stop: boolean }>({ stop: true });

  useEffect(() => subscribeMusic(setMusicList), []);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const added: ClipItem[] = [];
    for (const file of Array.from(files).slice(0, 10)) {
      const url = URL.createObjectURL(file);
      if (file.type.startsWith("video")) {
        const dur = await new Promise<number>((res) => {
          const v = document.createElement("video");
          v.preload = "metadata"; v.src = url;
          v.onloadedmetadata = () => res(v.duration || 3);
          v.onerror = () => res(3);
        });
        added.push({ id: Math.random().toString(36).slice(2), url, kind: "video", duration: dur, trimStart: 0, trimEnd: Math.min(dur, 15), text: "" });
      } else if (file.type.startsWith("image")) {
        added.push({ id: Math.random().toString(36).slice(2), url, kind: "image", duration: 3, trimStart: 0, trimEnd: 3, text: "" });
      }
    }
    if (added.length) { setClips((c) => [...c, ...added]); toast(`${added.length} clip(s) agregados`); }
  };

  const updateClip = (id: string, patch: Partial<ClipItem>) => {
    setClips((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const move = (idx: number, dir: -1 | 1) => {
    setClips((cs) => {
      const j = idx + dir;
      if (j < 0 || j >= cs.length) return cs;
      const copy = [...cs];
      [copy[idx], copy[j]] = [copy[j], copy[idx]];
      return copy;
    });
  };

  // Dibuja el fotograma actual de un clip en el canvas
  const drawFrame = (clip: ClipItem, src: HTMLVideoElement | HTMLImageElement, t: number) => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cv.width, cv.height);
    const w = cv.width, h = cv.height;
    const sw = (src as any).videoWidth || (src as any).naturalWidth || w;
    const sh = (src as any).videoHeight || (src as any).naturalHeight || h;
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale, dh = sh * scale;
    try { ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh); } catch { /* frame no listo */ }
    if (clip.text) {
      ctx.font = "bold 44px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(0,0,0,.7)";
      ctx.strokeText(clip.text, w / 2, h * 0.85);
      ctx.fillStyle = "#fff";
      ctx.fillText(clip.text, w / 2, h * 0.85);
    }
  };

  // Reproduce la secuencia (vista previa y exportación comparten esto)
  const playSequence = async (record: boolean, onDone: (blob: Blob | null) => void) => {
    if (!clips.length) { toast("Agrega clips primero"); return onDone(null); }
    const cv = canvasRef.current; if (!cv) return onDone(null);
    stopFlags.current = { stop: false };
    const stream = cv.captureStream(30);
    let audioCtx: AudioContext | null = null;
    if (record && music && audioRef.current) {
      try {
        audioCtx = new AudioContext();
        const src = audioCtx.createMediaElementSource(audioRef.current);
        const dest = audioCtx.createMediaStreamDestination();
        src.connect(dest); src.connect(audioCtx.destination);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      } catch { /* sin pista de audio */ }
    }
    const rec = record ? new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" }) : null;
    const chunks: Blob[] = [];
    if (rec) { rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(250); }

    const v = document.createElement("video");
    v.muted = !music; v.playsInline = true;
    const img = new Image();
    for (const clip of clips) {
      if (stopFlags.current.stop) break;
      if (clip.kind === "video") {
        await new Promise<void>((res) => {
          v.src = clip.url;
          v.onloadeddata = () => { v.currentTime = clip.trimStart; res(); };
          v.onerror = () => res();
        });
        await new Promise<void>((res) => {
          v.onseeked = () => res();
        });
        await v.play().catch(() => {});
        await new Promise<void>((res) => {
          const step = () => {
            if (stopFlags.current.stop) return res();
            if (v.currentTime >= clip.trimEnd || v.ended) return res();
            drawFrame(clip, v, v.currentTime);
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
        v.pause();
      } else {
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
          img.src = clip.url;
        });
        const until = Date.now() + clip.duration * 1000;
        await new Promise<void>((res) => {
          const step = () => {
            if (stopFlags.current.stop || Date.now() > until) return res();
            drawFrame(clip, img, 0);
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }
    }
    if (audioRef.current) audioRef.current.pause();
    if (audioCtx) { try { await audioCtx.close(); } catch { /* */ } }
    if (rec) {
      await new Promise<void>((res) => { rec.onstop = () => res(); rec.stop(); });
      onDone(new Blob(chunks, { type: "video/webm" }));
    } else onDone(null);
  };

  const preview = () => playSequence(false, () => {});
  const stopPreview = () => { stopFlags.current.stop = true; };

  const exportVideo = async () => {
    setExporting(true);
    setExportUrl(null);
    await playSequence(true, async (blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        setExportUrl(url);
        // Publicar directo al Feed: se guarda en la nube (media por partes)
        if (authUid && blob.size < 45 * 1024 * 1024) {
          try {
            const mediaUrl = await uploadRecordedBlob(authUid, blob, "video");
            await publishPostCloud(authUid, s.me.name || "Creador", s.me.grad, "🎬 Video creado en Hey U!", mediaUrl, "video");
            toast("¡Video publicado en Blynk!");
          } catch { toast("El video quedó descargado; no se pudo publicar"); }
        }
      } else toast("No se pudo exportar");
      setExporting(false);
    });
  };

  const cur = clips[selected];

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col">
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="left" size={20} /></button>
        <h1 className="font-bold flex-1">Editor de video</h1>
        <button onClick={exportVideo} disabled={exporting || !clips.length}
          className="grad text-white text-xs font-bold px-4 py-2.5 rounded-full disabled:opacity-50">
          {exporting ? "Exportando…" : "Exportar"}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4 pb-24">
        {/* Lienzo / vista previa */}
        <div className="relative rounded-3xl overflow-hidden border border-line bg-black">
          <canvas ref={canvasRef} width={720} height={1280} className="w-full aspect-[9/16] object-contain" />
          {clips.length === 0 && (
            <p className="absolute inset-0 grid place-items-center text-dim text-sm text-center px-8">
              Agrega clips de video o fotos para empezar
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <label className="flex-1 grad text-white text-center font-bold rounded-2xl py-3 text-sm cursor-pointer active:scale-[.98] transition">
            + Agregar video / fotos
            <input type="file" accept="video/*,image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
          </label>
          <button onClick={preview} disabled={!clips.length} className="border border-line rounded-2xl px-4 font-bold text-sm disabled:opacity-50"><Icon name="play" size={16} /></button>
          <button onClick={stopPreview} className="border border-line rounded-2xl px-4 font-bold text-sm"><Icon name="x" size={16} /></button>
        </div>

        {/* Música */}
        <div className="rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <Icon name="play" size={16} />
            <p className="font-bold text-sm flex-1">{music ? `${music.title} — ${music.artist}` : "Música de fondo (biblioteca libre)"}</p>
            <button onClick={() => setMusicPick((v) => !v)} className="text-xs font-bold px-3 py-2 rounded-full border border-line">{music ? "Cambiar" : "Elegir"}</button>
            {music && <button onClick={() => setMusic(null)} className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400">Quitar</button>}
          </div>
          {musicPick && (
            <div className="mt-3 space-y-2 max-h-[220px] overflow-y-auto">
              {musicList.length === 0 && <p className="text-[12px] text-dim">La biblioteca está vacía. El administrador añade canciones libres desde su panel.</p>}
              {musicList.map((m) => (
                <button key={m.id} onClick={() => { setMusic(m); setMusicPick(false); }}
                  className="w-full text-left rounded-2xl border border-line px-4 py-3 hover:bg-white/5">
                  <p className="text-sm font-semibold truncate">{m.title}</p>
                  <p className="text-[11px] text-dim truncate">{m.artist}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lista de clips */}
        {clips.map((c, i) => (
          <div key={c.id} className={`rounded-3xl border p-4 space-y-3 ${i === selected ? "border-[var(--accent)] bg-surface" : "border-line"}`}>
            <div className="flex items-center gap-2">
              <p className="font-bold text-sm flex-1">Clip {i + 1} {c.kind === "image" ? "(foto)" : `(${c.duration.toFixed(1)}s)`}</p>
              <button onClick={() => move(i, -1)} className="p-1.5 rounded-full border border-line" aria-label="Subir"><Icon name="left" size={13} /></button>
              <button onClick={() => move(i, 1)} className="p-1.5 rounded-full border border-line rotate-180" aria-label="Bajar"><Icon name="left" size={13} /></button>
              <button onClick={() => { setClips((cs) => cs.filter((x) => x.id !== c.id)); }} className="p-1.5 rounded-full bg-rose-500/15 text-rose-400" aria-label="Borrar"><Icon name="trash" size={13} /></button>
            </div>
            {c.kind === "video" && (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[11px] text-dim">Inicio: {c.trimStart.toFixed(1)}s
                  <input type="range" min={0} max={c.duration} step={0.1} value={c.trimStart}
                    onChange={(e) => updateClip(c.id, { trimStart: Math.min(Number(e.target.value), c.trimEnd - 0.5) })}
                    className="w-full accent-[var(--accent)]" />
                </label>
                <label className="text-[11px] text-dim">Fin: {c.trimEnd.toFixed(1)}s
                  <input type="range" min={0} max={c.duration} step={0.1} value={c.trimEnd}
                    onChange={(e) => updateClip(c.id, { trimEnd: Math.max(Number(e.target.value), c.trimStart + 0.5) })}
                    className="w-full accent-[var(--accent)]" />
                </label>
              </div>
            )}
            <input value={c.text} onChange={(e) => updateClip(c.id, { text: e.target.value })} placeholder="Texto sobre el video (opcional)"
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-2.5 text-sm outline-none" onFocus={() => setSelected(i)} />
            <button onClick={() => setSelected(i)} className="text-[11px] text-dim underline">Seleccionar este clip</button>
          </div>
        ))}
      </div>

      {music && <audio ref={audioRef} src={music.url} preload="auto" className="hidden" />}

      {exportUrl && (
        <div className="fixed bottom-4 left-4 right-4 max-w-[560px] mx-auto z-[130]">
          <a href={exportUrl} download="hey-u-video.webm"
            className="grad text-white font-bold rounded-2xl py-3.5 text-sm text-center block shadow-2xl">
            ⬇️ Descargar video exportado
          </a>
        </div>
      )}
    </div>
  );
}
