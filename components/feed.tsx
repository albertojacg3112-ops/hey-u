// Módulo Feed: publicaciones, comentarios y descubrir gente (estilo Tinder)
// Incluye publicidad intercalada entre publicaciones (monetización de la app gratuita)
"use client";
import React, { useMemo, useState } from "react";
import { useStore } from "./store";
import type { AdItem, Post } from "./types";
import { Avatar, EmptyState, PrimaryButton } from "./ui";
import { Icon } from "./icons";
import { gradCss, timeAgo } from "./data";

export function FeedTab() {
  const { s, openCamera, toast } = useStore();
  const [composeOpen, setComposeOpen] = useState(false);
  const [hiddenAds, setHiddenAds] = useState<string[]>([]);
  const ads = s.ads.filter((a) => !hiddenAds.includes(a.id));
  const discoverable = s.contacts.filter(
    (c) => c.distanceKm !== undefined && !s.likedProfiles.includes(c.id) && !s.passedProfiles.includes(c.id)
  );

  // Publicaciones intercaladas con publicidad (un anuncio cada 2 posts)
  const blocks: React.ReactNode[] = [];
  let adIdx = 0;
  s.posts.forEach((post, i) => {
    blocks.push(<PostCard key={post.id} post={post} />);
    if ((i + 1) % 2 === 0 && ads.length > 0) {
      const ad = ads[adIdx % ads.length];
      adIdx++;
      blocks.push(
        <AdCard key={`ad-${ad.id}-${i}`} ad={ad}
          onHide={() => setHiddenAds((h) => [...h, ad.id])}
          onCta={() => toast(`Anuncio de ${ad.brand} · la publicidad mantiene Hey U! gratis`)} />
      );
    }
  });

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="max-w-[640px] mx-auto w-full">
        {discoverable.length > 0 && <DiscoverRow />}
        <div className="px-4">
          <button onClick={() => setComposeOpen(true)}
            className="w-full flex items-center gap-3 bg-surface border border-line rounded-3xl px-4 py-3.5 mt-2 mb-1 text-left active:scale-[.99] transition">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={40} />
            <span className="flex-1 text-dim text-sm">¿Qué estás pensando, {s.me.name?.split(" ")[0] || "tú"}?</span>
            <span className="w-9 h-9 rounded-full grad grid place-items-center text-white shrink-0"><Icon name="camera" size={17} /></span>
          </button>
        </div>

        {s.posts.length === 0 && <EmptyState icon="home" title="Tu feed está vacío" desc="Publica algo o agrega fotos para verlas aquí" />}
        <div className="divide-y divide-line/60">{blocks}</div>

        {/* Cierre del feed: cómo funciona la monetización */}
        <div className="mx-4 my-4 rounded-3xl border border-dashed border-line bg-surface/60 p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl grad grid place-items-center text-white shrink-0"><Icon name="store" size={20} /></span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">Hey U! es gratis, siempre</p>
            <p className="text-[11px] text-dim">Los anuncios del feed pagan los servidores. ¿Tienes un negocio?</p>
          </div>
          <button onClick={() => toast("¡Genial! Escríbenos desde soporte para anunciarte")}
            className="text-xs font-bold rounded-full px-3 py-2 text-white shrink-0 active:scale-95 transition"
            style={{ background: "var(--accent)" }}>
            Anunciar
          </button>
        </div>
      </div>

      {composeOpen && <PostComposer onClose={() => setComposeOpen(false)} />}
    </div>
  );
}

// ============ Descubrir gente (carrusel estilo Tinder) ============
function DiscoverRow() {
  const { s, matchProfile, passProfile, openChat, chatOfContact, toast } = useStore();
  const discoverable = s.contacts.filter(
    (c) => c.distanceKm !== undefined && !s.likedProfiles.includes(c.id) && !s.passedProfiles.includes(c.id)
  );
  const [idx, setIdx] = useState(0);
  const [anim, setAnim] = useState<"like" | "pass" | null>(null);
  const [burstName, setBurstName] = useState<string | null>(null);
  const current = discoverable[Math.min(idx, discoverable.length - 1)];

  const act = (kind: "like" | "pass") => {
    if (!current) return;
    setAnim(kind);
    window.setTimeout(() => {
      if (kind === "like") {
        matchProfile(current.id);
        setBurstName(current.name.split(" ")[0]);
        window.setTimeout(() => setBurstName(null), 1600);
      } else {
        passProfile(current.id);
      }
      setAnim(null);
      setIdx((i) => i + 1);
    }, 260);
  };

  if (!current) return null;

  return (
    <div className="px-4 pt-3">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-bold flex items-center gap-2"><Icon name="sparkle" size={16} className="text-dim" /> Descubrir gente cerca</h3>
        <span className="text-xs text-dim">{idx}/{discoverable.length}</span>
      </div>
      <div
        className={`relative rounded-3xl overflow-hidden aspect-[4/5] max-h-[420px] transition-transform duration-200 ${anim === "like" ? "-rotate-6 translate-x-6" : anim === "pass" ? "rotate-6 -translate-x-6" : ""}`}
        style={{ background: gradCss(current.grad) }}
      >
        {current.photo && <img src={current.photo} alt={current.name} className="absolute inset-0 w-full h-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap max-w-[70%]">
          {current.interests?.map((tag) => (
            <span key={tag} className="text-[11px] font-semibold bg-black/50 backdrop-blur px-2.5 py-1 rounded-full text-white">{tag}</span>
          ))}
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-4 flex items-end gap-3">
          <div className="flex-1">
            <p className="text-white text-xl font-bold leading-tight">{current.name}</p>
            <p className="text-white/70 text-sm">{current.distanceKm} km de distancia</p>
            <p className="text-white/80 text-xs mt-1 line-clamp-2">{current.bio}</p>
          </div>
          <div className="flex gap-2.5">
            <button onClick={() => act("pass")}
              className="w-12 h-12 rounded-full bg-black/50 backdrop-blur border border-white/30 grid place-items-center text-white active:scale-90 transition" aria-label="Pasas">
              <Icon name="x" size={20} />
            </button>
            <button onClick={() => act("like")}
              className="grad w-12 h-12 rounded-full grid place-items-center text-white active:scale-90 transition shadow-lg" aria-label="Me interesa">
              <Icon name="heart" size={20} fill />
            </button>
          </div>
        </div>
      </div>
      {burstName && <MatchBurst name={burstName} />}
    </div>
  );
}

// ============ Celebración de match ============
function MatchBurst({ name }: { name: string }) {
  const hearts = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.5;
    const dist = 110 + Math.random() * 170;
    return {
      dx: `${Math.cos(angle) * dist}px`,
      dy: `${Math.sin(angle) * dist - 70}px`,
      rot: `${Math.random() * 140 - 70}deg`,
      delay: `${Math.random() * 0.25}s`,
      size: 18 + Math.random() * 26,
      color: ["#ec4899", "#f97316", "#8b5cf6", "#22d3ee", "#f43f5e"][i % 5],
    };
  }), []);
  return (
    <div className="fixed inset-0 z-[85] grid place-items-center pointer-events-none">
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative text-center match-pop px-6">
        <p
          className="text-4xl font-extrabold"
          style={{
            backgroundImage: "linear-gradient(135deg, var(--accent), var(--accent2) 65%, #22d3ee)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          ¡Es un Match!
        </p>
        <p className="text-white/85 text-sm mt-2">Tú y {name} ya pueden chatear</p>
      </div>
      <div className="absolute left-1/2 top-1/2 w-0 h-0">
        {hearts.map((h, i) => (
          <span
            key={i}
            className="heart-burst absolute"
            style={{ "--dx": h.dx, "--dy": h.dy, "--rot": h.rot, animationDelay: h.delay, color: h.color } as React.CSSProperties}
          >
            <svg width={h.size} height={h.size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
}

// ============ Tarjeta de publicidad ============
function AdCard({ ad, onHide, onCta }: { ad: AdItem; onHide: () => void; onCta: () => void }) {
  return (
    <div className="mx-4 my-3 rounded-3xl overflow-hidden border border-line bg-surface relative">
      <span className="absolute top-3 left-3 z-10 text-[10px] font-bold uppercase tracking-wide bg-black/55 text-white/90 backdrop-blur px-2.5 py-1 rounded-full">
        Publicidad
      </span>
      <button onClick={onHide} className="absolute top-2 right-2 z-10 p-2 rounded-full bg-black/40 text-white/80 active:scale-90 transition" aria-label="Ocultar anuncio">
        <Icon name="x" size={13} />
      </button>
      <img src={ad.image} alt={`Anuncio de ${ad.brand}`} className="h-40 w-full object-cover" draggable={false} />
      <div className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: ad.color }}>{ad.brand}</p>
        <p className="font-bold mt-0.5">{ad.title}</p>
        <p className="text-xs text-dim mt-1 leading-relaxed">{ad.body}</p>
        <button onClick={onCta}
          className="mt-3 w-full text-white text-sm font-bold rounded-xl py-2.5 active:scale-[.98] transition"
          style={{ background: ad.color }}>
          {ad.cta}
        </button>
      </div>
    </div>
  );
}

// ============ Tarjeta de publicación ============
function PostCard({ post }: { post: Post }) {
  const { s, likePost, addComment, toast, contactById, chatOfContact, openChat } = useStore();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [showAllComments, setShowAllComments] = useState(false);
  const author = post.userId === "me" ? null : contactById(post.userId);
  const name = post.userId === "me" ? (s.me.name || "Tú") : author?.name ?? "Contacto";

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Hey U!", text: post.text });
      else { await navigator.clipboard?.writeText(post.text); toast("Publicado copiado al portapapeles"); }
    } catch { toast("No se pudo compartir"); }
  };

  const visibleComments = showAllComments ? post.comments : post.comments.slice(-2);

  return (
    <div className="py-4 px-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} grad={author?.grad ?? s.me.grad} photo={author?.photo ?? s.me.photo} size={44} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{name}</p>
          <p className="text-[11px] text-dim">{timeAgo(post.time)} · Público</p>
        </div>
        <button onClick={() => toast("Opciones de la publicación")} className="p-2 text-dim" aria-label="Más opciones">
          <Icon name="more" size={18} />
        </button>
      </div>
      <p className="text-[14.5px] leading-snug mt-2.5 whitespace-pre-wrap">{post.text}</p>
      {post.media && (
        <div className="rounded-2xl overflow-hidden mt-2.5 -mx-1 bg-surface2">
          {post.mediaKind === "video"
            ? <video src={post.media} controls className="w-full max-h-[420px] object-cover" />
            : <img src={post.media} alt="Publicación" className="w-full max-h-[420px] object-cover" />}
        </div>
      )}
      <div className="flex items-center justify-between mt-1 text-xs text-dim px-1">
        <span>{post.likes} me gusta</span>
        <span>{post.comments.length} comentarios</span>
      </div>
      <div className="flex border-t border-line mt-1.5 pt-1">
        <button onClick={() => likePost(post.id)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition ${post.likedByMe ? "text-rose-400" : "text-dim hover:bg-white/5"}`}>
          <Icon name="heart" size={18} fill={post.likedByMe} /> Me gusta
        </button>
        <button onClick={() => setShowComments((v) => !v)} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="comment" size={18} /> Comentar
        </button>
        <button onClick={share} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="share" size={18} /> Compartir
        </button>
      </div>

      {showComments && (
        <div className="mt-2 space-y-2">
          {visibleComments.map((c) => {
            const cu = c.userId === "me" ? null : contactById(c.userId);
            const cn = c.userId === "me" ? (s.me.name || "Tú") : cu?.name ?? "Contacto";
            return (
              <div key={c.id} className="flex items-start gap-2">
                <Avatar name={cn} grad={cu?.grad ?? s.me.grad} photo={cu?.photo ?? s.me.photo} size={30} />
                <div className="bg-surface2 rounded-2xl px-3 py-2 flex-1 min-w-0">
                  <p className="text-xs font-semibold">{cn}</p>
                  <p className="text-[13px] leading-snug break-words">{c.text}</p>
                </div>
              </div>
            );
          })}
          {post.comments.length > 2 && !showAllComments && (
            <button onClick={() => setShowAllComments(true)} className="text-xs text-dim px-2 font-semibold">
              Ver los {post.comments.length} comentarios
            </button>
          )}
          <div className="flex items-center gap-2 pt-1">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={30} />
            <input
              value={commentText} onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && commentText.trim()) { addComment(post.id, commentText.trim()); setCommentText(""); } }}
              placeholder="Escribe un comentario..."
              className="flex-1 bg-surface2 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-dim"
            />
            {commentText.trim() && (
              <button onClick={() => { addComment(post.id, commentText.trim()); setCommentText(""); }} className="grad w-9 h-9 rounded-full grid place-items-center text-white" aria-label="Enviar comentario">
                <Icon name="send" size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============ Compositor de publicación ============
function PostComposer({ onClose }: { onClose: () => void }) {
  const { s, publishPost, openCamera, toast, setTab } = useStore();
  const [text, setText] = useState("");
  const [media, setMedia] = useState<{ src: string; kind: "image" | "video" } | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const publish = () => {
    if (!text.trim() && !media) { toast("Escribe algo o agrega una foto"); return; }
    publishPost(text.trim(), media?.src, media?.kind);
    toast("Publicación compartida");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[var(--bg)] flex flex-col">
      <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const reader = new FileReader();
        reader.onload = () => setMedia({ src: String(reader.result), kind: f.type.startsWith("video") ? "video" : "image" });
        reader.readAsDataURL(f);
        e.target.value = "";
      }} />
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 border-b border-line">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="x" size={20} /></button>
        <p className="font-bold">Crear publicación</p>
        <button onClick={publish} className="grad text-white text-sm font-bold px-4 py-2 rounded-full active:scale-95 transition">Publicar</button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={44} />
          <div>
            <p className="font-semibold text-sm">{s.me.name || "Tú"}</p>
            <span className="text-[11px] text-dim inline-flex items-center gap-1"><Icon name="globe" size={11} /> Público</span>
          </div>
        </div>
        <textarea
          value={text} onChange={(e) => setText(e.target.value)} autoFocus
          placeholder={`¿Qué estás pensando, ${s.me.name?.split(" ")[0] || "tú"}?`}
          className="w-full bg-transparent outline-none resize-none text-lg min-h-[120px] placeholder:text-dim"
        />
        {media && (
          <div className="relative rounded-2xl overflow-hidden bg-surface2">
            {media.kind === "video" ? <video src={media.src} controls className="w-full max-h-72" /> : <img src={media.src} alt="Adjunto" className="w-full max-h-72 object-cover" />}
            <button onClick={() => setMedia(null)} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 grid place-items-center text-white" aria-label="Quitar adjunto">
              <Icon name="x" size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="border-t border-line p-4 flex gap-2">
        <button onClick={() => fileRef.current?.click()}
          className="flex-1 flex items-center justify-center gap-2 bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold active:scale-95 transition">
          <Icon name="image" size={18} /> Foto o video
        </button>
        <button onClick={() => openCamera({ mode: "photo", allowSwitch: true, onCapture: (r) => setMedia({ src: r.src, kind: r.kind }) })}
          className="flex-1 flex items-center justify-center gap-2 bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold active:scale-95 transition">
          <Icon name="camera" size={18} /> Cámara
        </button>
      </div>
    </div>
  );
}
