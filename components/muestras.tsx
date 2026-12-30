"use client";
// ============================================================
// MUESTRAS DE LA COMUNIDAD · componentes · Hey U!
// Aquí viven las tarjetas y pantallas de las muestras que se ven
// en Blynk (publicaciones), Zyless (canales) y Novedades (historias).
// Las muestras NO usan la nube: son de solo lectura y cada botón
// invita amablemente a crear contenido propio (así nadie intenta
// comentar o comprar en algo que no existe).
// ============================================================
import React, { useState } from "react";
import { useStore } from "./store";
import { Avatar } from "./ui";
import { Icon } from "./icons";
import { timeAgo, gradCss, money } from "./data";
import {
  MUESTRAS_POSTS, MUESTRAS_CANALES, MUESTRAS_HISTORIAS,
  type SampleChannel,
} from "./muestras-datos";
import type { Post } from "./types";

// ============ BLYNK · muestras de publicaciones ============
export function MuestrasBlynk() {
  return (
    <div className="divide-y divide-line/60">
      <div className="px-4 pt-2 pb-1">
        <p className="text-[11px] font-bold text-dim uppercase tracking-wide">Muestras de la comunidad</p>
        <p className="text-[11px] text-dim mt-0.5">Ejemplos de lo que puedes publicar en Blynk</p>
      </div>
      {MUESTRAS_POSTS.map((p) => <SamplePostCard key={p.id} post={p} />)}
    </div>
  );
}

// Tarjeta de publicación de muestra (se ve como una publicación real,
// pero los botones invitan a crear contenido propio)
function SamplePostCard({ post }: { post: Post }) {
  const { toast } = useStore();
  const hint = () => toast("Es solo una muestra: publica la tuya y recibe likes de verdad");
  return (
    <div className="py-4 px-4">
      <div className="flex items-center gap-3">
        <Avatar name={post.userName || "Usuario"} grad={post.userGrad ?? ["#8b5cf6", "#ec4899"]} size={44} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{post.userName}</p>
          <p className="text-[11px] text-dim">{timeAgo(post.time)} · Público</p>
        </div>
        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-dim shrink-0">Muestra</span>
      </div>
      <div className="mt-2.5 text-sm leading-snug whitespace-pre-wrap break-words">{post.text}</div>
      {post.media && (
        <div className="rounded-2xl overflow-hidden mt-2.5 -mx-1 bg-surface2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.media} alt="Publicación" className="w-full max-h-[420px] object-cover" loading="lazy" />
        </div>
      )}
      <div className="flex items-center justify-between mt-1 text-xs text-dim px-1">
        <span>{post.likes} me gusta</span>
        <span>{post.commentsCount ?? 0} comentarios</span>
      </div>
      <div className="flex border-t border-line mt-1.5 pt-1">
        <button onClick={hint} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="heart" size={18} /> Me gusta
        </button>
        <button onClick={hint} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="comment" size={18} /> Comentar
        </button>
        <button onClick={hint} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="share" size={18} /> Compartir
        </button>
      </div>
    </div>
  );
}

// ============ ZYLESS · muestras de canales ============
export function MuestrasZyless({ onCrear }: { onCrear: () => void }) {
  const [open, setOpen] = useState<SampleChannel | null>(null);
  return (
    <div className="px-4 pb-2">
      <p className="text-xs font-bold text-dim uppercase tracking-wide mb-1">Muestras de canales</p>
      <p className="text-[11px] text-dim mb-2">Toca un canal para ver cómo funciona Zyless</p>
      {MUESTRAS_CANALES.map((c) => (
        <button key={c.id} onClick={() => setOpen(c)}
          className="w-full flex items-center gap-3 p-3 mb-2 rounded-3xl bg-surface border border-line text-left active:scale-[.99] transition">
          <div className="w-12 h-12 rounded-2xl grid place-items-center text-white font-bold text-lg shrink-0" style={{ background: gradCss(c.grad) }}>
            {c.name.slice(0, 1)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold truncate">{c.name}</span>
              {c.hasCatalog && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white shrink-0" style={{ background: "#2563eb" }}>SHOP</span>
              )}
            </div>
            <p className="text-xs text-dim truncate">{c.description}</p>
            <p className="text-[11px] text-dim">{c.members.toLocaleString("es-MX")} miembros</p>
          </div>
          <Icon name="right" size={16} className="text-dim shrink-0" />
        </button>
      ))}
      {open && <SampleChannelSheet muestra={open} onClose={() => setOpen(null)} onCrear={onCrear} />}
    </div>
  );
}

// Vista completa de un canal de muestra (igual que un canal real de Zyless)
function SampleChannelSheet({ muestra, onClose, onCrear }: { muestra: SampleChannel; onClose: () => void; onCrear: () => void }) {
  const { toast } = useStore();
  const [shopOpen, setShopOpen] = useState(false);
  const hint = () => toast("Canal de muestra: crea el tuyo para publicar de verdad");
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      {/* Encabezado */}
      <div className="glass border-b border-line flex items-center gap-2 px-2 pt-[max(env(safe-area-inset-top),10px)] pb-2 z-10">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver">
          <Icon name="left" size={20} />
        </button>
        <div className="w-10 h-10 rounded-xl grid place-items-center text-white font-bold" style={{ background: gradCss(muestra.grad) }}>
          {muestra.name.slice(0, 1)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate">{muestra.name}</p>
          <p className="text-[11px] text-dim">{muestra.members.toLocaleString("es-MX")} miembros · Muestra</p>
        </div>
        {muestra.hasCatalog && (
          <button onClick={() => setShopOpen((v) => !v)}
            className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-2 rounded-full bg-white/10 shrink-0">
            <Icon name="store" size={15} /> Catálogo
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto chat-dots px-4 py-4 space-y-3">
        <div className="p-4 rounded-3xl bg-surface border border-line">
          <p className="text-sm text-dim">{muestra.description}</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10">Por {muestra.ownerName}</span>
            {muestra.hasCatalog && (
              <button onClick={() => setShopOpen(true)} className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: "#2563eb" }}>
                Catálogo de venta
              </button>
            )}
          </div>
        </div>

        {/* Catálogo de la tienda */}
        {shopOpen && muestra.hasCatalog && (
          <div className="p-3 rounded-3xl bg-surface border border-line">
            <p className="font-bold text-sm mb-2">Catálogo de {muestra.name}</p>
            <div className="space-y-2">
              {(muestra.products ?? []).map((p) => (
                <div key={p.id} className="flex gap-3 rounded-2xl bg-white/5 border border-line p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt={p.title} className="w-16 h-16 rounded-xl object-cover shrink-0 bg-white/5" loading="lazy" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate">{p.title}</p>
                    {p.desc && <p className="text-[10px] text-dim truncate">{p.desc}</p>}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm font-extrabold" style={{ color: "var(--accent)" }}>{money(p.price)}</span>
                      <span className="text-[10px] text-dim">{p.stock > 0 ? `${p.stock} disponibles` : "agotado"}</span>
                    </div>
                  </div>
                  <button onClick={hint}
                    className="self-center text-xs font-bold px-3 py-2 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>
                    Comprar
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-dim mt-2 text-center">Así luce un catálogo de Hey U! Shop · crea tu canal y vende con directos</p>
          </div>
        )}

        {/* Publicaciones del canal */}
        {muestra.posts.map((p) => (
          <div key={p.id} className="flex flex-col items-start">
            <span className="text-[10px] text-dim px-1">{p.name} · {timeAgo(p.time)}</span>
            <div className="max-w-[85%] rounded-3xl bg-surface border border-line px-4 py-3">
              <p className="text-sm leading-snug break-words whitespace-pre-wrap">{p.text}</p>
              {p.kind === "image" && p.media && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={p.media} alt="Foto del canal" className="rounded-2xl mt-2 w-full max-h-64 object-cover" loading="lazy" />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Llamado final: crear canal propio */}
      <div className="glass border-t border-line px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)]">
        <button onClick={() => { onClose(); onCrear(); }}
          className="w-full grad text-white font-extrabold rounded-2xl py-3.5 text-sm active:scale-[.99] transition shadow-lg">
          ✨ Crear mi canal gratis en Zyless
        </button>
        <p className="text-[10px] text-dim text-center mt-1.5">Vende con catálogo y directos, o comparte tu pasión con la comunidad</p>
      </div>
    </div>
  );
}

// ============ NOVEDADES · muestras de historias ============
export function MuestrasNovedades() {
  const [idx, setIdx] = useState<number | null>(null);
  return (
    <>
      {MUESTRAS_HISTORIAS.map((h, i) => (
        <button key={h.id} onClick={() => setIdx(i)} className="flex flex-col items-center gap-1.5 shrink-0 w-[72px]">
          <div className="relative">
            <Avatar name={h.name} grad={h.grad} size={64} ring seen={false} />
            <span className="absolute -top-0.5 -right-0.5 text-[8px] font-extrabold bg-black/60 text-white rounded-full px-1.5 py-0.5 border border-white/20">Muestra</span>
          </div>
          <span className="text-[11px] truncate w-full text-center">{h.name.split(" ")[0]}</span>
        </button>
      ))}
      {idx !== null && (
        <SampleStoryViewer
          idx={idx}
          onClose={() => setIdx(null)}
          onNav={(n) => setIdx(n)}
        />
      )}
    </>
  );
}

// Visor simple de historias de muestra (con navegación entre muestras)
function SampleStoryViewer({ idx, onClose, onNav }: { idx: number; onClose: () => void; onNav: (n: number) => void }) {
  const items = MUESTRAS_HISTORIAS;
  const h = items[idx];
  if (!h) return null;
  const next = () => (idx + 1 < items.length ? onNav(idx + 1) : onClose());
  const prev = () => (idx - 1 >= 0 ? onNav(idx - 1) : null);
  return (
    <div className="fixed inset-0 z-[140] bg-black flex flex-col" onClick={next}>
      {/* Barras de progreso */}
      <div className="flex gap-1 px-3 pt-[max(env(safe-area-inset-top),10px)]">
        {items.map((_, i) => (
          <div key={i} className="h-0.5 flex-1 rounded-full bg-white/25 overflow-hidden">
            <div className="h-full bg-white" style={{ width: i <= idx ? "100%" : "0%" }} />
          </div>
        ))}
      </div>
      {/* Autor */}
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar name={h.name} grad={h.grad} size={34} />
        <div className="flex-1 min-w-0">
          <p className="text-white text-sm font-semibold">{h.name}</p>
          <p className="text-white/60 text-[10px]">{timeAgo(h.time)} · Muestra de la comunidad</p>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="p-2 text-white/80" aria-label="Cerrar">
          <Icon name="x" size={20} />
        </button>
      </div>
      {/* Imagen */}
      <div className="flex-1 relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={h.src} alt={h.texto} className="w-full h-full object-cover" draggable={false} />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-10">
          <p className="text-white text-sm font-medium">{h.texto}</p>
          <div className="flex gap-2 mt-3">
            <button onClick={(e) => { e.stopPropagation(); prev(); }} disabled={idx === 0}
              className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 text-white text-xs font-bold rounded-full py-2.5 disabled:opacity-40">
              <Icon name="left" size={14} /> Anterior
            </button>
            <button onClick={(e) => { e.stopPropagation(); next(); }}
              className="flex-1 flex items-center justify-center gap-1.5 bg-white/10 text-white text-xs font-bold rounded-full py-2.5">
              {idx + 1 < items.length ? <>Siguiente <Icon name="right" size={14} /></> : <>Cerrar <Icon name="x" size={14} /></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
