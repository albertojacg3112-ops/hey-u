// Módulo Canales: canales de ventas con productos y canales de video
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import type { Channel, Product, VideoItem } from "./types";
import { EmptyState, Modal, PrimaryButton, Sheet, useEscape } from "./ui";
import { Icon } from "./icons";
import { gradCss, money, timeAgo } from "./data";

export function ChannelsTab() {
  const { s, openChannel } = useStore();
  const [createOpen, setCreateOpen] = useState(false);
  const joined = s.channels.filter((c) => c.joined);
  const explore = s.channels.filter((c) => !c.joined);

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Canales</h2>
        {joined.map((ch) => <ChannelCard key={ch.id} channel={ch} onOpen={() => openChannel(ch.id)} />)}
        {joined.length === 0 && <EmptyState icon="radio" title="Sin canales" desc="Únete a un canal o crea el tuyo para publicar productos y videos" />}
      </div>

      {explore.length > 0 && (
        <div className="px-4 pb-4">
          <p className="text-xs font-bold text-dim uppercase tracking-wide mb-2">Descubre canales</p>
          {explore.map((ch) => <ChannelCard key={ch.id} channel={ch} onOpen={() => openChannel(ch.id)} />)}
        </div>
      )}

      <div className="px-4">
        <button onClick={() => setCreateOpen(true)}
          className="grad w-full text-white font-semibold rounded-2xl py-3.5 active:scale-[.98] transition shadow-lg shadow-black/30">
          Crear mi canal
        </button>
      </div>

      <CreateChannelModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function ChannelCard({ channel, onOpen }: { channel: Channel; onOpen: () => void }) {
  const { toggleJoinChannel } = useStore();
  const lastContent = channel.products?.length
    ? `${channel.products.length} productos en venta`
    : channel.videos?.length
      ? `${channel.videos.length} videos publicados`
      : channel.posts?.length ? `${channel.posts.length} publicaciones` : "Nuevo canal";
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-3 p-3 mb-2 rounded-3xl bg-surface border border-line text-left active:scale-[.99] transition">
      <div className="w-12 h-12 rounded-2xl grid place-items-center text-white font-bold text-lg shrink-0" style={{ background: gradCss(channel.grad) }}>
        {channel.name.slice(0, 1)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold truncate">{channel.name}</span>
          {channel.verified && (
            <span className="w-4 h-4 rounded-full bg-sky-500 grid place-items-center shrink-0"><Icon name="check" size={10} stroke={3} /></span>
          )}
        </div>
        <p className="text-xs text-dim truncate">{lastContent}</p>
        <p className="text-[11px] text-dim">{channel.members.toLocaleString("es-MX")} miembros · {channel.kind === "sales" ? "Ventas" : "Videos"}</p>
      </div>
      {!channel.joined && (
        <span onClick={(e) => { e.stopPropagation(); toggleJoinChannel(channel.id); }}
          className="text-xs font-bold px-3.5 py-2 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>
          Unirme
        </span>
      )}
      <Icon name="right" size={16} className="text-dim shrink-0" />
    </button>
  );
}

// ============ Crear canal ============
function CreateChannelModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createChannel, openChannel, toast } = useStore();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"sales" | "video">("sales");
  const [desc, setDesc] = useState("");
  const close = () => { setName(""); setDesc(""); setKind("sales"); onClose(); };
  const create = () => {
    if (!name.trim()) return;
    const id = createChannel(name.trim(), kind, desc.trim() || (kind === "sales" ? "Canal de ventas" : "Canal de videos"));
    toast("Canal creado");
    openChannel(id);
    close();
  };
  return (
    <Modal open={open} onClose={close} title="Crear canal">
      <div className="space-y-3">
        <div>
          <label className="text-xs font-bold text-dim uppercase tracking-wide">Nombre</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mi tienda, mis videos..."
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm mt-1" />
        </div>
        <div>
          <label className="text-xs font-bold text-dim uppercase tracking-wide">Tipo de canal</label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button onClick={() => setKind("sales")}
              className={`p-3.5 rounded-2xl border text-left transition ${kind === "sales" ? "border-white/50 bg-white/10" : "border-line bg-surface2"}`}>
              <span className="w-9 h-9 rounded-xl grid place-items-center text-white mb-1.5" style={{ background: "#8b5cf6" }}><Icon name="bag" size={18} /></span>
              <span className="block text-sm font-semibold">Ventas</span>
              <span className="block text-[11px] text-dim">Publica productos con precios</span>
            </button>
            <button onClick={() => setKind("video")}
              className={`p-3.5 rounded-2xl border text-left transition ${kind === "video" ? "border-white/50 bg-white/10" : "border-line bg-surface2"}`}>
              <span className="w-9 h-9 rounded-xl grid place-items-center text-white mb-1.5" style={{ background: "#22d3ee" }}><Icon name="film" size={18} /></span>
              <span className="block text-sm font-semibold">Videos</span>
              <span className="block text-[11px] text-dim">Publica videos para tu audiencia</span>
            </button>
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-dim uppercase tracking-wide">Descripción</label>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="De qué trata tu canal"
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm mt-1 resize-none" />
        </div>
        <PrimaryButton onClick={create} disabled={!name.trim()} className="w-full">Crear canal</PrimaryButton>
      </div>
    </Modal>
  );
}

// ============ Vista de canal ============
export function ChannelView({ channelId }: { channelId: string }) {
  const { s, openChannel, toggleJoinChannel, buyProduct, addComment, toast, now } = useStore();
  const ch = s.channels.find((c) => c.id === channelId);
  const [buySheet, setBuySheet] = useState<Product | null>(null);
  const [videoOpen, setVideoOpen] = useState<VideoItem | null>(null);
  const [broadcast, setBroadcast] = useState("");
  const [address, setAddress] = useState("");
  const [pay, setPay] = useState<"card" | "oxxo" | "heyu">("card");
  useEscape(() => openChannel(null), true);

  if (!ch) return null;
  const remainingLive = (item: VideoItem) => null; // placeholder

  const doBroadcast = () => {
    if (!broadcast.trim()) return;
    const posts = ch.posts ?? [];
    ch.posts = [...posts, { id: `bp-${Date.now()}`, userId: "me", text: broadcast.trim(), time: Date.now() }];
    setBroadcast("");
    toast("Publicación enviada al canal");
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      {/* Encabezado */}
      <div className="glass border-b border-line flex items-center gap-3 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 z-10">
        <button onClick={() => openChannel(null)} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver">
          <Icon name="left" size={20} />
        </button>
        <div className="w-10 h-10 rounded-xl grid place-items-center text-white font-bold" style={{ background: gradCss(ch.grad) }}>
          {ch.name.slice(0, 1)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-sm truncate">{ch.name}</p>
            {ch.verified && <span className="w-4 h-4 rounded-full bg-sky-500 grid place-items-center shrink-0"><Icon name="check" size={10} stroke={3} /></span>}
          </div>
          <p className="text-[11px] text-dim">{ch.members.toLocaleString("es-MX")} miembros</p>
        </div>
        <button onClick={() => { toggleJoinChannel(ch.id); toast(ch.joined ? "Saliste del canal" : "Te uniste al canal"); }}
          className={`text-xs font-bold px-3.5 py-2 rounded-full shrink-0 ${ch.joined ? "bg-white/10 text-dim" : "text-white"}`}
          style={!ch.joined ? { background: "var(--accent)" } : undefined}>
          {ch.joined ? "Saliendo" : "Unirme"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto chat-dots px-4 py-4 space-y-3 pb-24">
        <div className="p-4 rounded-3xl bg-surface border border-line">
          <p className="text-sm text-dim">{ch.description}</p>
          <div className="flex gap-2 mt-2">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10">{ch.kind === "sales" ? "Canal de ventas" : "Canal de videos"}</span>
            {ch.joined && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: "var(--accent)" }}>Miembro</span>}
          </div>
        </div>

        {/* Publicaciones del canal */}
        {(ch.posts ?? []).map((p) => (
          <div key={p.id} className={`flex ${p.userId === "me" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-snug ${p.userId === "me" ? "text-white rounded-br-md" : "bg-surface2 rounded-bl-md"}`}
              style={p.userId === "me" ? { background: "linear-gradient(135deg, var(--accent), var(--accent2))" } : undefined}>
              {p.text}
              <span className="block text-[10px] opacity-70 text-right mt-1">{timeAgo(p.time, now)}</span>
            </div>
          </div>
        ))}

        {/* Productos */}
        {ch.kind === "sales" && (ch.products ?? []).map((p) => (
          <div key={p.id} className="rounded-3xl overflow-hidden bg-surface border border-line">
            <img src={p.image} alt={p.title} className="h-44 w-full object-cover" />
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-bold leading-tight">{p.title}</h4>
                <span className="text-lg font-bold shrink-0" style={{ color: "var(--accent)" }}>{money(p.price)}</span>
              </div>
              <p className="text-xs text-dim mt-1">{p.desc}</p>
              <div className="flex items-center gap-2 mt-3">
                <button onClick={() => setBuySheet(p)} disabled={!ch.joined}
                  className="grad text-white text-sm font-bold rounded-2xl px-4 py-2.5 flex-1 active:scale-95 transition disabled:opacity-40">
                  Comprar
                </button>
                <button onClick={() => toast("Enlace del producto copiado")}
                  className="w-11 h-11 rounded-2xl bg-surface2 border border-line grid place-items-center text-dim active:scale-95 transition" aria-label="Compartir producto">
                  <Icon name="share" size={17} />
                </button>
              </div>
              {p.stock <= 10 && <p className="text-[11px] text-amber-400 font-semibold mt-2">Últimas {p.stock} piezas</p>}
            </div>
          </div>
        ))}

        {/* Videos */}
        {ch.kind === "video" && (ch.videos ?? []).map((v) => (
          <button key={v.id} onClick={() => setVideoOpen(v)} className="w-full rounded-3xl overflow-hidden bg-surface border border-line text-left active:scale-[.99] transition">
            <div className="relative">
              {v.thumb && <img src={v.thumb} alt={v.title} className="h-44 w-full object-cover" />}
              <span className="absolute inset-0 grid place-items-center">
                <span className="w-14 h-14 rounded-full bg-black/55 backdrop-blur grid place-items-center text-white"><Icon name="play" size={22} fill /></span>
              </span>
              {v.duration && <span className="absolute bottom-2 right-2 text-[11px] font-bold bg-black/70 text-white px-2 py-0.5 rounded-md">{v.duration}</span>}
            </div>
            <div className="p-3.5">
              <p className="font-semibold text-sm leading-snug">{v.title}</p>
              <p className="text-[11px] text-dim mt-1 flex items-center gap-1.5">
                <Icon name="eye" size={13} /> {v.views} vistas · {timeAgo(v.time, now)}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Publicar en mi canal */}
      {ch.joined && (
        <div className="glass border-t border-line px-3 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] flex items-center gap-2">
          <input
            value={broadcast} onChange={(e) => setBroadcast(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") doBroadcast(); }}
            placeholder={ch.kind === "sales" ? "Publica una oferta a tus miembros..." : "Publica algo a tus seguidores..."}
            className="flex-1 bg-surface border border-line rounded-full px-4 py-3 text-sm outline-none placeholder:text-dim"
          />
          <button onClick={doBroadcast} disabled={!broadcast.trim()}
            className="grad w-11 h-11 rounded-full grid place-items-center text-white disabled:opacity-40 shrink-0" aria-label="Publicar">
            <Icon name="send" size={18} />
          </button>
        </div>
      )}

      {/* Hoja de compra */}
      <Sheet open={!!buySheet} onClose={() => setBuySheet(null)} title="Confirmar pedido">
        {buySheet && (
          <div>
            <div className="flex gap-3 items-center bg-surface2 rounded-2xl p-3 border border-line">
              <img src={buySheet.image} alt={buySheet.title} className="w-16 h-16 rounded-xl object-cover" />
              <div className="flex-1">
                <p className="font-semibold text-sm">{buySheet.title}</p>
                <p className="font-bold" style={{ color: "var(--accent)" }}>{money(buySheet.price)}</p>
              </div>
            </div>
            <div className="mt-4">
              <label className="text-xs font-bold text-dim uppercase tracking-wide">Dirección de envío</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle, número, colonia, ciudad"
                className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm mt-1" />
            </div>
            <div className="mt-4">
              <label className="text-xs font-bold text-dim uppercase tracking-wide">Forma de pago</label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {([
                  { v: "card", label: "Tarjeta" },
                  { v: "oxxo", label: "OXXO" },
                  { v: "heyu", label: "HeyU Pay" },
                ] as const).map((o) => (
                  <button key={o.v} onClick={() => setPay(o.v)}
                    className={`py-3 rounded-2xl border text-sm font-semibold transition ${pay === o.v ? "border-white/50 bg-white/10" : "border-line bg-surface2 text-dim"}`}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between mt-4 text-sm">
              <span className="text-dim">Envío</span>
              <span className="font-semibold">{buySheet.price >= 999 ? "Gratis" : money(99)}</span>
            </div>
            <div className="flex items-center justify-between mt-1 text-base font-bold">
              <span>Total</span>
              <span style={{ color: "var(--accent)" }}>{money(buySheet.price + (buySheet.price >= 999 ? 0 : 99))}</span>
            </div>
            <PrimaryButton className="w-full mt-4" onClick={() => { buyProduct(ch.id, buySheet.id); setBuySheet(null); }}>
              Confirmar pedido
            </PrimaryButton>
            <p className="text-[11px] text-dim text-center mt-2">Demo: no se realiza ningún cargo real</p>
          </div>
        )}
      </Sheet>

      {/* Reproductor de video */}
      {videoOpen && <VideoPlayer item={videoOpen} onClose={() => setVideoOpen(null)} />}
    </div>
  );
}

// ============ Reproductor de video ============
function VideoPlayer({ item, onClose }: { item: VideoItem; onClose: () => void }) {
  const isReal = !!item.src;
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);

  React.useEffect(() => {
    if (!isReal && playing) {
      const iv = window.setInterval(() => setProgress((p) => (p >= 100 ? 100 : p + 1.2)), 100);
      return () => window.clearInterval(iv);
    }
  }, [isReal, playing]);

  return (
    <div className="fixed inset-0 z-[75] bg-black/95 flex flex-col" onClick={onClose}>
      <div className="flex items-center justify-between p-3 pt-[max(env(safe-area-inset-top),12px)]">
        <span className="text-white/80 text-sm font-semibold">{item.title}</span>
        <button onClick={onClose} className="p-2 rounded-full text-white/80" aria-label="Cerrar"><Icon name="x" size={20} /></button>
      </div>
      <div className="flex-1 grid place-items-center p-4" onClick={(e) => e.stopPropagation()}>
        {isReal ? (
          <video src={item.src} controls autoPlay className="max-w-full max-h-full rounded-2xl" />
        ) : (
          <div className="w-full max-w-md aspect-video rounded-2xl overflow-hidden relative bg-black">
            {item.thumb && <img src={item.thumb} alt={item.title} className="absolute inset-0 w-full h-full object-cover opacity-60" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            {!playing || progress >= 100 ? (
              <button onClick={() => { setProgress(0); setPlaying(true); }} className="absolute inset-0 grid place-items-center" aria-label="Reproducir">
                <span className="w-20 h-20 rounded-full grad grid place-items-center text-white shadow-2xl"><Icon name="play" size={30} fill /></span>
              </button>
            ) : (
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="flex items-end gap-1 h-10 mb-3 overflow-hidden opacity-80">
                  {Array.from({ length: 36 }).map((_, i) => (
                    <span key={i} className="w-[4px] rounded-full bg-white/80" style={{ height: playing ? `${4 + Math.abs(Math.sin((i + progress) * 0.8)) * 36}px` : "4px", transition: "height .12s" }} />
                  ))}
                </div>
                <div className="h-1 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full grad" style={{ width: `${progress}%` }} />
                </div>
                <div className="flex justify-between text-[11px] text-white/70 mt-1">
                  <span>Reproduciendo demo...</span>
                  <button onClick={() => setPlaying(false)} className="font-bold">Pausar</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="p-4 text-center text-white/50 text-xs">
        {item.views} vistas · Canal Hey U!
      </div>
    </div>
  );
}
