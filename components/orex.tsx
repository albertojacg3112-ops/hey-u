"use client";
// ============================================================
// OREX · estudio de videos con inteligencia artificial (Hey U!)
//
// El usuario escribe una idea; Orex genera varias escenas con IA
// (misma tecnología de imágenes que Flux Studio), las monta en un
// video vertical con movimiento de cámara y fundidos, le puede poner
// música de la biblioteca libre y lo publica en Blynk.
// Vive dentro del botón "+" → "Orex · Video con IA".
// ============================================================
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { useDictado, BotonDictado } from "./voz";
import { subscribeMusic, publishPostCloud, type MusicTrack } from "./cloud";
import { uploadRecordedBlob } from "./storage";

const W = 720, H = 1280;          // video vertical 9:16
const SCENE_SEC = 2.8;            // segundos por escena
const FADE = 0.45;                // fundido entre escenas

const IDEAS = [
  "Un atardecer tropical con olas doradas y palmeras al viento",
  "Recorrido por una ciudad futurista con luces de neón",
  "Un café acogedor en otoño, hojas cayendo lentamente",
  "Aventura en la montaña entre nubes al amanecer",
];

const STYLE_HINTS = [
  "vista amplia, toma general",
  "acercamiento a los detalles",
  "ángulo diferente, contrapicado",
  "primer plano emotivo, luz cálida",
  "gran final, cielo y colores intensos",
];

type Scene = { url: string | null; status: "wait" | "loading" | "ok" | "fail" };

export function OrexSheet({ onClose }: { onClose: () => void }) {
  const { authUid, s, toast } = useStore();
  const [prompt, setPrompt] = useState("");

  // Dictado por voz: la idea se escribe sola mientras hablas
  const { escuchando, toggle: toggleDictado } = useDictado((t) => setPrompt(t));

  const [count, setCount] = useState(4);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [musicList, setMusicList] = useState<MusicTrack[]>([]);
  const [musicPick, setMusicPick] = useState(false);
  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const stopRef = useRef<{ stop: boolean }>({ stop: true });

  useEffect(() => subscribeMusic(setMusicList), []);

  const doneCount = useMemo(() => scenes.filter((x) => x.status === "ok").length, [scenes]);

  // Genera una escena: pide una imagen con IA y la trae como archivo local
  const genScene = async (idx: number, p: string) => {
    setScenes((cur) => cur.map((sc, i) => (i === idx ? { url: null, status: "loading" } : sc)));
    const hint = STYLE_HINTS[idx % STYLE_HINTS.length];
    const full = `${p} — ${hint}`;
    try {
      const r = await fetch("/api/studio-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: full }),
      });
      const d = await r.json();
      if (!d?.url) throw new Error("sin_url");
      // Traer la imagen como archivo local para poder montar el video
      const img = await fetch(d.url);
      if (!img.ok) throw new Error("carga");
      const blob = await img.blob();
      const local = URL.createObjectURL(blob);
      setScenes((cur) => cur.map((sc, i) => (i === idx ? { url: local, status: "ok" } : sc)));
    } catch {
      setScenes((cur) => cur.map((sc, i) => (i === idx ? { url: null, status: "fail" } : sc)));
    }
  };

  const generateAll = async () => {
    const p = prompt.trim();
    if (!p) { toast("Escribe la idea de tu video"); return; }
    if (!authUid) { toast("Entra con tu cuenta para usar Orex"); return; }
    stopRef.current = { stop: true };
    setVideoUrl(null);
    setScenes(Array.from({ length: count }, () => ({ url: null, status: "wait" as const })));
    for (let i = 0; i < count; i++) {
      if (stopRef.current.stop) return;
      await genScene(i, p);
    }
  };

  const retryScene = (idx: number) => {
    const p = prompt.trim();
    if (!p) { toast("Escribe primero la idea del video"); return; }
    void genScene(idx, p);
  };

  // Dibuja una escena con movimiento de cámara (zoom lento alterno)
  const drawScene = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, idx: number, local: number, alpha: number) => {
    const k = Math.min(SCENE_SEC, Math.max(0, local)) / SCENE_SEC;
    const zoomIn = idx % 2 === 0;
    const zoom = zoomIn ? 1.04 + k * 0.12 : 1.16 - k * 0.12;
    const sw = img.naturalWidth || W, sh = img.naturalHeight || H;
    const base = Math.max(W / sw, H / sh) * zoom;
    const dw = sw * base, dh = sh * base;
    const dx = (W - dw) / 2, dy = (H - dh) / 2 - k * 18;
    ctx.save();
    ctx.globalAlpha = alpha;
    try { ctx.drawImage(img, dx, dy, dw, dh); } catch { /* fotograma no listo */ }
    ctx.restore();
  };

  const drawCoverFallback = (ctx: CanvasRenderingContext2D, idx: number) => {
    ctx.save();
    const grads = [
      ["#1e3a8a", "#7c3aed"], ["#7c3aed", "#db2777"], ["#0f766e", "#22d3ee"], ["#b45309", "#f59e0b"], ["#312e81", "#0ea5e9"],
    ];
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, grads[idx % grads.length][0]);
    g.addColorStop(1, grads[idx % grads.length][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.font = "bold 44px sans-serif";
    ctx.textAlign = "center";
    const words = prompt.trim().split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      if ((line + " " + w).length > 24) { lines.push(line.trim()); line = w; } else line += " " + w;
    }
    if (line.trim()) lines.push(line.trim());
    lines.slice(0, 4).forEach((ln, i) => ctx.fillText(ln, W / 2, H / 2 - 90 + i * 62));
    ctx.restore();
  };

  // Monta el video: graba el lienzo (y la música si hay) y exporta .webm
  const build = async () => {
    if (!scenes.length || building) return;
    const ready = scenes.map(async (sc) => {
      if (!sc.url) return null;
      const img = new Image();
      const ok = await new Promise<boolean>((res) => {
        img.onload = () => res(true); img.onerror = () => res(false); img.src = sc.url!;
      });
      return ok ? img : null;
    });
    const imgs = await Promise.all(ready);
    if (!imgs.some(Boolean)) { toast("Genera al menos una escena primero"); return; }

    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    setBuilding(true); setProgress(0); setVideoUrl(null);
    stopRef.current = { stop: false };

    const stream = cv.captureStream(30);
    let audioCtx: AudioContext | null = null;
    if (music && audioRef.current) {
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

    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start(250);

    const total = scenes.length * SCENE_SEC;
    const t0 = performance.now();
    await new Promise<void>((res) => {
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        if (stopRef.current.stop || t >= total) {
          ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
          return res();
        }
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        const idx = Math.min(Math.floor(t / SCENE_SEC), scenes.length - 1);
        const local = t - idx * SCENE_SEC;
        const img = imgs[idx];
        if (img) drawScene(ctx, img, idx, local, 1); else drawCoverFallback(ctx, idx);
        if (local > SCENE_SEC - FADE && idx < scenes.length - 1) {
          const a = (local - (SCENE_SEC - FADE)) / FADE;
          const nx = imgs[idx + 1];
          if (nx) drawScene(ctx, nx, idx + 1, 0, a); else drawCoverFallback(ctx, idx + 1);
        }
        setProgress(Math.round((t / total) * 100));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    if (audioRef.current) audioRef.current.pause();
    if (audioCtx) { try { await audioCtx.close(); } catch { /* */ } }
    await new Promise<void>((res) => { rec.onstop = () => res(); rec.stop(); });
    const blob = new Blob(chunks, { type: "video/webm" });
    blobRef.current = blob;
    setVideoUrl(URL.createObjectURL(blob));
    setBuilding(false);
  };

  const publish = async () => {
    if (!videoUrl || !authUid) return;
    const blob = blobRef.current;
    if (!blob) { toast("Vuelve a montar el video"); return; }
    if (blob.size >= 45 * 1024 * 1024) { toast("El video es muy grande; descárgalo y súbelo desde Blynk"); return; }
    setPublishing(true);
    try {
      const mediaUrl = await uploadRecordedBlob(authUid, blob, "video");
      await publishPostCloud(authUid, s.me.name || "Creador", s.me.grad,
        `🎬 ${prompt.trim().slice(0, 120) || "Video creado con Orex"}`, mediaUrl, "video");
      toast("¡Video publicado en Blynk!");
      onClose();
    } catch {
      toast("No se pudo publicar; tu video quedó en pantalla para descargar");
    }
    setPublishing(false);
  };

  return (
    <div className="fixed inset-0 z-[125] bg-[var(--bg)] flex flex-col" onClick={(e) => e.stopPropagation()}>
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver"><Icon name="left" size={20} /></button>
        <div className="min-w-0">
          <h1 className="font-bold leading-tight">Orex · Video con IA</h1>
          <p className="text-[10px] text-dim">escribe una idea y la IA monta un video vertical</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4">
        {/* Idea */}
        <div className="rounded-3xl border border-line bg-surface p-4">
          <p className="text-xs font-bold mb-2">¿Qué video creamos hoy?</p>
          <div className="relative">
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ej: un viaje al amanecer por la costa con olas doradas"
              rows={3} maxLength={300}
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 pr-14 text-sm outline-none focus:border-[var(--accent)] resize-none" />
            <div className="absolute top-2.5 right-2.5">
              <BotonDictado onTexto={(t) => setPrompt(t)} vivo={escuchando} alTocar={toggleDictado} />
            </div>
          </div>
          {escuchando && <p className="text-[10px] text-rose-400 mt-1 font-bold">Escuchando… di tu idea y la IA monta el video</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            {IDEAS.slice(0, 2).map((idea) => (
              <button key={idea} onClick={() => setPrompt(idea)}
                className="text-[10px] font-semibold text-dim border border-line rounded-full px-2.5 py-1.5 hover:bg-white/10 transition">
                {idea.length > 36 ? idea.slice(0, 36) + "…" : idea}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-3">
            <p className="text-[11px] font-bold text-dim">Escenas:</p>
            {[3, 4, 5].map((n) => (
              <button key={n} onClick={() => setCount(n)}
                className={`w-9 h-9 rounded-full text-sm font-bold border transition ${count === n ? "grad text-white border-transparent" : "border-line text-dim"}`}>{n}</button>
            ))}
            <button onClick={generateAll} disabled={scenes.some((x) => x.status === "loading")}
              className="ml-auto grad text-white font-bold rounded-2xl px-5 py-3 text-sm disabled:opacity-60 active:scale-95 transition">
              {scenes.length ? "Generar de nuevo" : "✨ Generar escenas"}
            </button>
          </div>
        </div>

        {/* Generando / escenas */}
        {scenes.length > 0 && (
          <div className="rounded-3xl border border-line bg-surface p-3">
            <p className="text-[11px] text-dim px-1 pb-2">
              {scenes.some((x) => x.status === "loading")
                ? "La IA está pintando tus escenas… (puede tardar 10-30 s cada una)"
                : `${doneCount} de ${scenes.length} escenas listas · toca una escena para rehacerla`}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {scenes.map((sc, i) => (
                <button key={i} onClick={() => sc.status === "ok" && retryScene(i)}
                  className="relative aspect-[9/16] rounded-2xl overflow-hidden border border-line bg-white/5 grid place-items-center active:scale-95 transition">
                  {sc.status === "ok" && sc.url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={sc.url} alt={`Escena ${i + 1}`} className="w-full h-full object-cover" />
                  )}
                  {sc.status === "loading" && <span className="w-6 h-6 rounded-full border-2 border-white/20 border-t-[var(--accent)] animate-spin" />}
                  {sc.status === "wait" && <span className="text-[10px] font-bold text-dim">#{i + 1}</span>}
                  {sc.status === "fail" && <span className="text-[10px] font-bold text-amber-400 px-1 text-center">Reintentar</span>}
                  <span className="absolute top-1.5 left-1.5 text-[9px] font-extrabold bg-black/55 text-white rounded-full px-1.5 py-0.5">{i + 1}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Música */}
        <div className="rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <Icon name="play" size={16} />
            <p className="font-bold text-sm flex-1">{music ? `${music.title} — ${music.artist}` : "Música de fondo (opcional)"}</p>
            <button onClick={() => setMusicPick((v) => !v)} className="text-xs font-bold px-3 py-2 rounded-full border border-line">{music ? "Cambiar" : "Elegir"}</button>
            {music && <button onClick={() => setMusic(null)} className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400">Quitar</button>}
          </div>
          {musicPick && (
            <div className="mt-3 space-y-2 max-h-[200px] overflow-y-auto">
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

        {/* Vista previa del lienzo (un solo lienzo siempre montado) */}
        <div className={building || videoUrl ? "rounded-3xl overflow-hidden border border-line bg-black" : "hidden"}>
          <canvas ref={canvasRef} width={W} height={H} className="w-full aspect-[9/16] object-contain" />
        </div>

        {/* Montar / resultado */}
        {doneCount > 0 && !building && !videoUrl && (
          <button onClick={build} className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm active:scale-[.99] transition">
            🎬 Montar el video ({doneCount} escenas · ~{Math.round(doneCount * SCENE_SEC)} s)
          </button>
        )}
        {building && (
          <div className="rounded-3xl border border-line bg-surface p-4 text-center">
            <div className="w-10 h-10 rounded-full border-4 border-white/15 border-t-[var(--accent)] animate-spin mx-auto" />
            <p className="text-xs text-dim mt-3">Montando tu video… {progress}%</p>
          </div>
        )}
        {videoUrl && (
          <div className="rounded-3xl border border-line bg-surface p-4 space-y-2.5">
            <p className="font-bold text-sm text-center">🎉 ¡Tu video está listo!</p>
            <button onClick={publish} disabled={publishing}
              className="grad w-full text-white font-bold rounded-2xl py-3.5 text-sm disabled:opacity-60">
              {publishing ? "Publicando…" : "Publicar en Blynk"}
            </button>
            <a href={videoUrl} download="hey-u-orex.webm"
              className="block w-full border border-line font-bold rounded-2xl py-3 text-sm text-center hover:bg-white/5 transition">
              ⬇️ Descargar video
            </a>
            <button onClick={() => setVideoUrl(null)}
              className="w-full text-[11px] text-dim font-bold rounded-2xl py-2 hover:bg-white/5 transition">
              Montar otra versión
            </button>
          </div>
        )}

        <p className="text-[10px] text-dim text-center pb-2">
          Orex está dentro del botón ＋ de Hey U! · videos verticales creados con inteligencia artificial
        </p>
        <p className="text-center text-[10px] text-dim">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
      </div>

      {music && <audio ref={audioRef} src={music.url} preload="auto" className="hidden" />}
    </div>
  );
}
