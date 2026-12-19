// Módulo Feed: publicaciones reales en la nube (fotos y videos en Storage),
// comentarios, previsualización de enlaces con imagen e invitación de amigos
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import type { Post } from "./types";
import { Avatar, EmptyState, PrimaryButton } from "./ui";
import { Icon } from "./icons";
import { timeAgo } from "./data";
import { InviteModal } from "./invite";
import { uploadMediaFile } from "./storage";
import { MImg, MVideo } from "./media-view";
import { RichTextWithPreview } from "./link-preview";

export function FeedTab() {
  const { s, toast } = useStore();
  const [composeOpen, setComposeOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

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

        {s.posts.length === 0 && (
          <div className="px-4 mt-2">
            <div className="rounded-3xl border border-line bg-surface p-5 text-center">
              <EmptyState icon="home" title="Tu feed está vacío" desc="Publica tu primera publicación o invita a tus amigos para llenarlo de vida" />
              <button onClick={() => setInviteOpen(true)}
                className="grad w-full text-white font-semibold rounded-2xl py-3 mt-2 flex items-center justify-center gap-2 active:scale-[.98] transition">
                <Icon name="users" size={17} /> Invitar amigos
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-line/60">
          {s.posts.map((post) => <PostCard key={post.id} post={post} />)}
        </div>
      </div>

      {composeOpen && <PostComposer onClose={() => setComposeOpen(false)} />}
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}

// ============ Tarjeta de publicación ============
function PostCard({ post }: { post: Post }) {
  const { s, authUid, likePost, addComment, loadComments, toast, chatOfContact, openChat } = useStore();
  const [showComments, setShowComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [showAllComments, setShowAllComments] = useState(false);
  const isMine = post.userId === authUid;
  const name = isMine ? (s.me.name || "Tú") : (post.userName || "Usuario");
  const grad = isMine ? s.me.grad : (post.userGrad ?? ["#8b5cf6", "#ec4899"]);
  const photo = isMine ? s.me.photo : undefined;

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
    <div className="py-4 px-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} grad={grad} photo={photo} size={44} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">{name}</p>
          <p className="text-[11px] text-dim">{timeAgo(post.time)} · Público</p>
        </div>
        {!isMine && (
          <button onClick={msgAuthor} className="p-2 text-dim hover:text-ink" aria-label="Escribir mensaje">
            <Icon name="chat" size={18} />
          </button>
        )}
        {isMine && (
          <button onClick={() => toast("Puedes eliminar tu publicación desde Opciones (próximamente)")} className="p-2 text-dim" aria-label="Más opciones">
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
      </div>

      {showComments && (
        <div className="mt-2 space-y-2">
          {visibleComments.map((c) => {
            const cu = c.userId === authUid;
            const cn = cu ? (s.me.name || "Tú") : (c.userName || "Usuario");
            return (
              <div key={c.id} className="flex items-start gap-2">
                <Avatar name={cn} grad={cu ? s.me.grad : (c.userGrad ?? grad)} photo={cu ? s.me.photo : undefined} size={30} />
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
