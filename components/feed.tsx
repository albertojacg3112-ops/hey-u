// Módulo Feed: publicaciones reales en la nube, comentarios con edición y
// borrado por press largo, previsualización de enlaces e invitación de amigos
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import type { Comment, Post } from "./types";
import { Avatar, EmptyState, PrimaryButton } from "./ui";
import { Icon } from "./icons";
import { timeAgo } from "./data";
import { InviteModal } from "./invite";
import { uploadMediaFile } from "./storage";
import { MImg, MVideo } from "./media-view";
import { RichTextWithPreview } from "./link-preview";
import { ActionSheet, ConfirmSheet, EditSheet, EditedTag, useLongPress, type MenuAction } from "./actions";
import { subscribeAds, subscribeGiftCatalog, sendGiftCloud, subscribeBannedUids, subscribeMonetization, type AdDoc, type GiftItem, type MonetizationConfig } from "./cloud";
import { useEffect } from "react";

// Usuarios bloqueados por el administrador: sus publicaciones se
// ocultan de la red (la lista vive en config/banned y la mantiene
// el panel de administrador).
function useBannedUids(): string[] {
  const [banned, setBanned] = useState<string[]>([]);
  useEffect(() => subscribeBannedUids(setBanned), []);
  return banned;
}

// ============================================================
// REGALAR GOLD COINS EN PUBLICACIONES (monetización de creadores)
// Un solo listener del catálogo para TODO el feed (no uno por post).
// El envío usa sendGiftCloud(null, autor, regalo): reparto 50/50,
// el autor reclama su 50% en su Monedero, igual que en los directos.
// ============================================================
let _feedGifts: GiftItem[] = [];
let _feedGiftsReady = false;
let _feedGiftsStarted = false;
const _feedGiftListeners = new Set<() => void>();
function useFeedGifts(): GiftItem[] {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    _feedGiftListeners.add(fn);
    if (!_feedGiftsStarted) {
      _feedGiftsStarted = true;
      subscribeGiftCatalogSafe();
    } else if (_feedGiftsReady) {
      fn();
    }
    return () => { _feedGiftListeners.delete(fn); };
  }, []);
  return _feedGifts;
}
function subscribeGiftCatalogSafe() {
  subscribeGiftCatalog((list) => {
    _feedGifts = (list ?? []).filter((g) => g.active !== false);
    _feedGiftsReady = true;
    _feedGiftListeners.forEach((f) => f());
  });
}

function PostGift({ toUid }: { toUid: string }) {
  const { authUid, toast } = useStore();
  const gifts = useFeedGifts();
  const [open, setOpen] = useState(false);
  const [floats, setFloats] = useState<{ id: number; emoji: string }[]>([]);

  const send = async (g: GiftItem) => {
    if (!authUid) { toast("Entra con tu cuenta para regalar"); return; }
    try {
      await sendGiftCloud(null, toUid, g);
      toast(`Enviaste ${g.name} · el creador recibe el 50%`);
      setOpen(false);
      const id = Date.now() + Math.random();
      setFloats((f) => [...f, { id, emoji: g.emoji ?? "🎁" }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 2400);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast(msg === "Monedas insuficientes" ? "No tienes suficientes Gold Coins · recárgalos en tu Monedero" : (msg || "No se pudo enviar el regalo"));
    }
  };

  return (
    <div className="relative flex-1 flex min-w-0">
      <button onClick={() => setOpen((v) => !v)}
        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition whitespace-nowrap">
        <span>🎁</span> Regalar
      </button>
      {open && (
        <div className="absolute bottom-10 right-0 w-[240px] max-h-[260px] overflow-y-auto bg-surface border border-line rounded-3xl shadow-2xl p-3 z-30">
          <p className="text-[11px] text-dim px-1 pb-2">El creador recibe el <b className="text-ink">50%</b> · el resto sostiene Hey U!</p>
          <div className="grid grid-cols-3 gap-2">
            {gifts.map((g) => (
              <button key={g.id} onClick={() => send(g)}
                className="flex flex-col items-center gap-1 rounded-2xl bg-white/5 border border-line px-1 py-2 hover:bg-white/10 active:scale-95 transition">
                <span className="text-2xl leading-none">{g.emoji}</span>
                <span className="text-[10px] font-semibold truncate w-full text-center">{g.name}</span>
                <span className="text-[10px]" style={{ color: "var(--accent)" }}>{g.priceCoins ?? 0} 🪙</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {floats.map((f) => (
        <span key={f.id} className="pointer-events-none absolute left-1/2 bottom-8 text-2xl"
          style={{ animation: "postgift-float 2.2s ease-out forwards" }}>{f.emoji}</span>
      ))}
      <style>{`@keyframes postgift-float { 0% { transform: translateX(-50%) translateY(0) scale(.8); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateX(-50%) translateY(-120px) scale(1.3); opacity: 0 } }`}</style>
    </div>
  );
}

// Tarjeta de publicidad (la crea el administrador desde su panel)
function AdCard({ ad }: { ad: AdDoc }) {
  return (
    <a href={ad.url || "#"} target={ad.url ? "_blank" : undefined} rel="noreferrer"
      className="block rounded-3xl border border-line bg-surface p-4 mt-3 active:scale-[.99] transition">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-dim">Publicidad</span>
        <span className="text-[11px] font-bold" style={{ color: ad.color || "var(--accent)" }}>{ad.brand}</span>
      </div>
      <p className="font-bold text-sm mt-2">{ad.title}</p>
      {ad.body && <p className="text-[12px] text-dim mt-0.5">{ad.body}</p>}
      <span className="inline-block grad text-white text-xs font-bold px-3.5 py-2 rounded-full mt-3">{ad.cta}</span>
    </a>
  );
}

export function FeedTab() {
  const { s, toast } = useStore();
  const [composeOpen, setComposeOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [ads, setAds] = useState<AdDoc[]>([]);
  // Monetización controlada por el dueño: interruptor y frecuencia de anuncios
  const [monet, setMonet] = useState<MonetizationConfig>({ adsOn: true, adsEvery: 4 });
  const banned = useBannedUids();
  const visible = banned.length ? s.posts.filter((p) => !banned.includes(p.userId)) : s.posts;

  // El botón "+" del menú Crear abre el compositor del feed
  useEffect(() => {
    const onCompose = () => setComposeOpen(true);
    window.addEventListener("heyu-compose", onCompose);
    return () => window.removeEventListener("heyu-compose", onCompose);
  }, []);
  // Anuncios del administrador, con la frecuencia que fije en su panel
  useEffect(() => subscribeAds(setAds), []);
  useEffect(() => subscribeMonetization(setMonet), []);

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="max-w-[640px] mx-auto w-full">
        <div className="px-4">
          <button onClick={() => setComposeOpen(true)}
            className="w-full flex items-center gap-3 bg-surface border border-line rounded-3xl px-4 py-3.5 mt-2 mb-1 text-left active:scale-[.99] transition">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={40} />
            <span className="flex-1 text-dim text-sm">¿Qué estás pensando, {s.me.name?.split(" ")[0] || "tú"}?</span>
            <span className="w-9 h-9 rounded-full grad grid place-items-center text-white shrink-0"><Icon name="camera" size={17} /></span>
          </button>
        </div>

        {visible.length === 0 && (
          <div className="px-4 mt-2">
            <div className="rounded-3xl border border-line bg-surface p-5 text-center">
              <EmptyState icon="home" title="Tu Blynk está vacío" desc="Publica tu primera publicación o invita a tus amigos para llenarlo de vida" />
              <button onClick={() => setInviteOpen(true)}
                className="grad w-full text-white font-semibold rounded-2xl py-3 mt-2 flex items-center justify-center gap-2 active:scale-[.98] transition">
                <Icon name="users" size={17} /> Invitar amigos
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-line/60">
          {visible.map((post, i) => (
            <React.Fragment key={post.id}>
              <PostCard post={post} />
              {(monet.adsOn && ads.length > 0) && (i + 1) % monet.adsEvery === 0 && (
                <div className="py-1"><AdCard ad={ads[Math.floor(i / monet.adsEvery) % ads.length]} /></div>
              )}
            </React.Fragment>
          ))}
          {monet.adsOn && ads.length > 0 && visible.length > 0 && visible.length % monet.adsEvery !== 0 && <div className="py-1"><AdCard ad={ads[0]} /></div>}
        </div>
      </div>

      {composeOpen && <PostComposer onClose={() => setComposeOpen(false)} />}
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}

// ============ Burbuja de comentario (press largo para editar/borrar) ============
function CommentBubble({ c, grad, mine, onMenu }: {
  c: Comment; grad: [string, string]; mine: boolean; onMenu: () => void;
}) {
  const { s, authUid } = useStore();
  const cn = mine ? (s.me.name || "Tú") : (c.userName || "Usuario");
  const press = useLongPress(mine ? onMenu : undefined);
  return (
    <div className="flex items-start gap-2">
      <Avatar name={cn} grad={mine ? s.me.grad : (c.userGrad ?? grad)} photo={mine ? s.me.photo : undefined} size={30} />
      <div className="bg-surface2 rounded-2xl px-3 py-2 flex-1 min-w-0" {...press}>
        <p className="text-xs font-semibold">{cn}<EditedTag edited={c.edited} /></p>
        <p className="text-[13px] leading-snug break-words">{c.text}</p>
      </div>
    </div>
  );
}

// ============ Tarjeta de publicación ============
function PostCard({ post }: { post: Post }) {
  const { s, authUid, likePost, addComment, loadComments, deletePost, editPost, deleteComment, editComment, toast, chatOfContact, openChat } = useStore();
  const [showComments, setShowComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [showAllComments, setShowAllComments] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menuComment, setMenuComment] = useState<Comment | null>(null);
  const [confirmDelComment, setConfirmDelComment] = useState<Comment | null>(null);
  const [editingComment, setEditingComment] = useState<Comment | null>(null);
  const [busyDel, setBusyDel] = useState(false);
  const isMine = post.userId === authUid;
  const name = isMine ? (s.me.name || "Tú") : (post.userName || "Usuario");
  const grad = isMine ? s.me.grad : (post.userGrad ?? ["#8b5cf6", "#ec4899"]);
  const photo = isMine ? s.me.photo : undefined;

  // Press largo en la publicación: abre el menú Editar/Eliminar (solo tuyas)
  const press = useLongPress(isMine ? () => setMenuOpen(true) : undefined);

  const menuActions: MenuAction[] = isMine ? [
    { icon: "edit", label: "Editar", onClick: () => setEditing(true) },
    { icon: "trash", label: "Eliminar", danger: true, onClick: () => setConfirmDel(true) },
  ] : [];

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Hey U!", text: post.text });
      else { await navigator.clipboard?.writeText(post.text); toast("Publicado copiado al portapapeles"); }
    } catch { toast("No se pudo compartir"); }
  };

  const toggleComments = () => {
    if (!commentsLoaded) { loadComments(post.id); setCommentsLoaded(true); }
    setShowComments((v) => !v);
  };

  const send = () => {
    if (!commentText.trim()) return;
    void addComment(post.id, commentText.trim());
    setCommentText("");
    if (!commentsLoaded) { loadComments(post.id); setCommentsLoaded(true); }
    setShowComments(true);
  };

  const msgAuthor = () => {
    // mandarle un mensaje directo al autor (si es un amigo)
    const c = s.contacts.find((x) => x.id === post.userId);
    if (!c) { toast("Conecta con esta persona para chatear"); return; }
    const chat = chatOfContact(c.id);
    openChat(chat.id);
  };

  const visibleComments = showAllComments ? post.comments : post.comments.slice(-2);

  return (
    <div className="py-4 px-4" {...press}>
      <div className="flex items-center gap-3">
        <Avatar name={name} grad={grad} photo={photo} size={44} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{name}</p>
          <p className="text-[11px] text-dim">{timeAgo(post.time)} · Público<EditedTag edited={post.edited} /></p>
        </div>
        {!isMine && (
          <button onClick={msgAuthor} className="p-2 text-dim hover:text-ink" aria-label="Escribir mensaje">
            <Icon name="chat" size={18} />
          </button>
        )}
        {isMine && (
          <button onClick={() => setMenuOpen(true)} className="p-2 text-dim hover:text-ink" aria-label="Más opciones">
            <Icon name="more" size={18} />
          </button>
        )}
      </div>
      <div className="mt-2.5"><RichTextWithPreview text={post.text} /></div>
      {post.media && (
        <div className="rounded-2xl overflow-hidden mt-2.5 -mx-1 bg-surface2">
          {post.mediaKind === "video"
            ? <MVideo src={post.media} controls className="w-full max-h-[420px] object-cover" />
            : <MImg src={post.media} alt="Publicación" className="w-full max-h-[420px] object-cover" />}
        </div>
      )}
      <div className="flex items-center justify-between mt-1 text-xs text-dim px-1">
        <span>{post.likes} me gusta</span>
        <span>{post.commentsCount ?? post.comments.length} comentarios</span>
      </div>
      <div className="flex border-t border-line mt-1.5 pt-1">
        <button onClick={() => likePost(post.id)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition ${post.likedByMe ? "text-rose-400" : "text-dim hover:bg-white/5"}`}>
          <Icon name="heart" size={18} fill={post.likedByMe} /> Me gusta
        </button>
        <button onClick={toggleComments} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="comment" size={18} /> Comentar
        </button>
        <button onClick={share} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-dim hover:bg-white/5 transition">
          <Icon name="share" size={18} /> Compartir
        </button>
        {post.userId !== authUid && <PostGift toUid={post.userId} />}
      </div>

      {showComments && (
        <div className="mt-2 space-y-2">
          {visibleComments.map((c) => (
            <CommentBubble
              key={c.id}
              c={c}
              grad={grad}
              mine={c.userId === authUid}
              onMenu={() => setMenuComment(c)}
            />
          ))}
          {post.comments.length > 2 && !showAllComments && (
            <button onClick={() => setShowAllComments(true)} className="text-xs text-dim px-2 font-semibold">
              Ver los {post.comments.length} comentarios
            </button>
          )}
          {post.comments.length === 0 && commentsLoaded && (
            <p className="text-xs text-dim px-2">Sé el primero en comentar</p>
          )}
          <div className="flex items-center gap-2 pt-1">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={30} />
            <input
              value={commentText} onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") send(); }}
              placeholder="Escribe un comentario..."
              className="flex-1 bg-surface2 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-dim"
            />
            {commentText.trim() && (
              <button onClick={send} className="grad w-9 h-9 rounded-full grid place-items-center text-white" aria-label="Enviar comentario">
                <Icon name="send" size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Menú y confirmaciones de la publicación (press largo o botón ⋮) */}
      <ActionSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Opciones de tu publicación" actions={menuActions} />
      <ConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={async () => { setBusyDel(true); try { await deletePost(post.id); } finally { setBusyDel(false); } }}
        busy={busyDel}
        label={post.text ? `tu publicación "${post.text.slice(0, 40)}"` : "tu publicación y su foto/video"}
      />
      <EditSheet
        open={editing}
        onClose={() => setEditing(false)}
        initial={post.text}
        title="Editar publicación"
        onSave={async (text) => { await editPost(post.id, text); }}
      />

      {/* Menú y confirmaciones del comentario propio */}
      <ActionSheet
        open={!!menuComment}
        onClose={() => setMenuComment(null)}
        title="Opciones de tu comentario"
        actions={[
          { icon: "edit", label: "Editar", onClick: () => setEditingComment(menuComment) },
          { icon: "trash", label: "Eliminar", danger: true, onClick: () => setConfirmDelComment(menuComment) },
        ]}
      />
      <ConfirmSheet
        open={!!confirmDelComment}
        onClose={() => setConfirmDelComment(null)}
        onConfirm={async () => { if (confirmDelComment) await deleteComment(post.id, confirmDelComment.id); setConfirmDelComment(null); }}
        label={confirmDelComment ? `tu comentario "${confirmDelComment.text.slice(0, 40)}"` : "tu comentario"}
      />
      <EditSheet
        open={!!editingComment}
        onClose={() => setEditingComment(null)}
        initial={editingComment?.text ?? ""}
        title="Editar comentario"
        onSave={async (text) => { if (editingComment) await editComment(post.id, editingComment.id, text); }}
      />
    </div>
  );
}

// ============ Compositor de publicación ============
function PostComposer({ onClose }: { onClose: () => void }) {
  const { s, authUid, publishPost, openCamera, toast } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const [media, setMedia] = useState<{ src: string; kind: "image" | "video" } | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const publish = async () => {
    if (!text.trim() && !media) { toast("Escribe algo o agrega una foto"); return; }
    setBusy(true);
    try {
      await publishPost(text.trim(), media?.src, media?.kind);
      toast("Publicación compartida");
      onClose();
    } catch {
      toast("No se pudo publicar; revisa tu conexión");
    }
    setBusy(false);
  };

  const pickFile = async (file: File) => {
    if (!authUid) return;
    setPct(0);
    try {
      // Sube el archivo real (foto o video) a Firebase Storage
      const res = await uploadMediaFile(authUid, file, setPct);
      setMedia({ src: res.url, kind: res.kind === "video" ? "video" : "image" });
    } catch (e: any) {
      toast(e?.message ?? "No se pudo subir el archivo");
    }
    setPct(null);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[var(--bg)] flex flex-col">
      <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickFile(f); }} />
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 border-b border-line">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar"><Icon name="x" size={20} /></button>
        <p className="font-bold">Crear publicación</p>
        <button onClick={() => void publish()} disabled={busy} className="grad text-white text-sm font-bold px-4 py-2 rounded-full active:scale-95 transition disabled:opacity-40">
          {busy ? "Publicando…" : "Publicar"}
        </button>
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
            {media.kind === "video" ? <MVideo src={media.src} controls className="w-full max-h-72" /> : <MImg src={media.src} alt="Adjunto" className="w-full max-h-72 object-cover" />}
            <button onClick={() => setMedia(null)} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 grid place-items-center text-white" aria-label="Quitar adjunto">
              <Icon name="x" size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="border-t border-line p-4 flex gap-2">
        <button onClick={() => fileRef.current?.click()}
          className="flex-1 flex items-center justify-center gap-2 bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold active:scale-95 transition">
          <Icon name="image" size={18} /> Foto / Video
        </button>
        <button onClick={() => openCamera({ mode: "photo", allowSwitch: true, onCapture: (r) => { setMedia({ src: r.src, kind: r.kind === "video" ? "video" : "image" }); } })}
          className="flex-1 flex items-center justify-center gap-2 bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold active:scale-95 transition">
          <Icon name="camera" size={18} /> Cámara
        </button>
      </div>
      {pct !== null && (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full grad rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] text-dim">Subiendo {pct}%</span>
          </div>
        </div>
      )}
    </div>
  );
}
