// Tarjeta de previsualización de enlaces con imagen (OpenGraph).
// Detecta URLs en el texto y muestra imagen + título + descripción.
// Usada en canales, chats y feed. La consulta la hace la API
// /api/link-preview del servidor (por CORS).
"use client";
import React, { useEffect, useState } from "react";

export interface LinkMeta { url: string; title: string; desc?: string; image?: string }

const URL_RE = /(https?:\/\/[^\s<>"']+)/gi;

export function firstUrl(text?: string): string | null {
  if (!text) return null;
  const m = text.match(URL_RE);
  return m ? m[0] : null;
}

const cache = new Map<string, LinkMeta>();

export async function fetchLinkMeta(url: string): Promise<LinkMeta> {
  const hit = cache.get(url);
  if (hit) return hit;
  const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
  const data = await res.json();
  const meta: LinkMeta = {
    url: data.url ?? url,
    title: data.title ?? url,
    desc: data.desc || undefined,
    image: data.image || undefined,
  };
  cache.set(url, meta);
  return meta;
}

export function LinkPreviewCard({ meta, compact }: { meta: LinkMeta; compact?: boolean }) {
  let host = meta.url;
  try { host = new URL(meta.url).hostname.replace(/^www\./, ""); } catch { /* */ }
  return (
    <a href={meta.url} target="_blank" rel="noreferrer noopener"
      className={`block rounded-2xl overflow-hidden border border-line bg-surface2 ${compact ? "w-full" : "w-full"} mt-1.5 active:scale-[.99] transition`}
      onClick={(e) => e.stopPropagation()}>
      {meta.image && (
        <div className={compact ? "h-28 w-full overflow-hidden bg-black/30" : "h-44 w-full overflow-hidden bg-black/30"}>
          <img src={meta.image} alt={meta.title} className="w-full h-full object-cover" loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
        </div>
      )}
      <div className="px-3 py-2.5">
        <p className="text-[10px] font-bold uppercase tracking-wide text-dim truncate">{host}</p>
        <p className={`font-semibold leading-snug mt-0.5 line-clamp-2 ${compact ? "text-[13px]" : "text-sm"}`}>{meta.title}</p>
        {meta.desc && <p className={`text-dim mt-0.5 line-clamp-2 ${compact ? "text-[11px]" : "text-xs"}`}>{meta.desc}</p>}
      </div>
    </a>
  );
}

// Envuelve texto que puede contener una URL y añade la tarjeta de preview.
export function RichTextWithPreview({ text, compact }: { text?: string; compact?: boolean }) {
  const [meta, setMeta] = useState<LinkMeta | null>(null);
  const url = firstUrl(text);

  useEffect(() => {
    if (!url) { setMeta(null); return; }
    let alive = true;
    // Espera un poco: si el usuario está escribiendo, no spameamos la API
    const t = window.setTimeout(() => {
      fetchLinkMeta(url).then((m) => { if (alive) setMeta(m); }).catch(() => { /* */ });
    }, 400);
    return () => { alive = false; window.clearTimeout(t); };
  }, [url]);

  return (
    <>
      <p className="text-[14.5px] leading-snug whitespace-pre-wrap break-words">{text}</p>
      {url && meta && <LinkPreviewCard meta={meta} compact={compact} />}
    </>
  );
}
