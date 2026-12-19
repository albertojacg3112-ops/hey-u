// ============================================================
// MImg / MVideo / MAudio / MFileLink — componentes de medios
// Resuelven automáticamente las URLs "heyu-media://" de Firestore
// (las descargan, las unen y las convierten en blob: locales).
// http(s):, data: y blob: pasan sin cambios, así que también sirven
// para enlaces externos y contenido antiguo.
// ============================================================
"use client";
import React, { useEffect, useState } from "react";
import { resolveMediaUrl, subscribeMedia, getMediaMeta } from "./storage";

// Hook: convierte cualquier src en una URL mostrable
export function useMediaSrc(src?: string | null): string | undefined {
  const [out, setOut] = useState<string | undefined>(() => (src && !src.startsWith("heyu-media://") ? src : undefined));
  useEffect(() => {
    if (!src) { setOut(undefined); return; }
    if (!src.startsWith("heyu-media://")) { setOut(src); return; }
    let alive = true;
    const run = () => { resolveMediaUrl(src).then((u) => { if (alive) setOut(u); }).catch(() => { /* se queda en vacío */ }); };
    run();
    const off = subscribeMedia(src, run);
    return () => { alive = false; off(); };
  }, [src]);
  return out;
}

interface CommonProps { className?: string; style?: React.CSSProperties; onClick?: (e: React.MouseEvent) => void }

// ---------- Imagen ----------
export function MImg({ src, alt, className, style, onClick, loading, draggable }: {
  src?: string | null; alt?: string; className?: string; style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void; loading?: "lazy" | "eager"; draggable?: boolean;
}) {
  const resolved = useMediaSrc(src);
  if (src && !resolved) {
    // Mientras llega de Firestore: cuadro neutro con el mismo tamaño
    return <span className={className} style={{ ...style, display: "inline-block", background: "rgba(255,255,255,0.06)" }} aria-hidden="true" />;
  }
  if (!resolved) return null;
  return <img src={resolved} alt={alt ?? ""} className={className} style={style} onClick={onClick} loading={loading} draggable={draggable} />;
}

// ---------- Video ----------
export function MVideo({ src, controls, className, style, onClick, preload, autoPlay, playsInline, muted, loop }: {
  src?: string | null; controls?: boolean; className?: string; style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void; preload?: "auto" | "metadata" | "none";
  autoPlay?: boolean; playsInline?: boolean; muted?: boolean; loop?: boolean;
}) {
  const resolved = useMediaSrc(src);
  const poster = src ? getMediaMeta(src)?.poster : undefined;
  if (src && !resolved) {
    // Miniatura del video mientras llega
    if (poster) return <img src={poster} alt="Video" className={className} style={style} />;
    return <span className={className} style={{ ...style, display: "inline-block", background: "rgba(255,255,255,0.06)" }} aria-hidden="true" />;
  }
  if (!resolved) return null;
  return (
    <video
      src={resolved} controls={controls} className={className} style={style} onClick={onClick}
      preload={preload} autoPlay={autoPlay} playsInline={playsInline} muted={muted} loop={loop}
    />
  );
}

// ---------- Audio (nota de voz) ----------
export function MAudio({ src, controls, className }: { src?: string | null; controls?: boolean; className?: string }) {
  const resolved = useMediaSrc(src);
  if (!resolved) return <span className="h-8 w-full max-w-[210px] rounded-full bg-white/5 inline-block" aria-hidden="true" />;
  return <audio src={resolved} controls={controls} className={className} />;
}

// ---------- Enlace de descarga de archivo ----------
export function MFileLink({ href, children, className, downloadName }: {
  href?: string | null; children: React.ReactNode; className?: string; downloadName?: string;
}) {
  const resolved = useMediaSrc(href);
  const open = async (e: React.MouseEvent) => {
    if (!href) return;
    e.preventDefault();
    const url = resolved ?? await resolveMediaUrl(href).catch(() => undefined);
    if (!url) return;
    const meta = getMediaMeta(href);
    if (meta?.name || downloadName) {
      const a = document.createElement("a");
      a.href = url;
      a.download = meta?.name || downloadName || "archivo";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      window.open(url, "_blank", "noopener");
    }
  };
  return (
    <a href={resolved ?? "#"} className={className} onClick={open} rel="noreferrer">
      {children}
    </a>
  );
}
