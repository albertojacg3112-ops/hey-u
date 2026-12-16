// Módulo Novedades: círculos de historias, visor a pantalla completa y creador
// Los estados se ven tocando el círculo de perfil de cada contacto (foto o video de 3-5 s)
"use client";
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import type { StoryItem } from "./types";
import { Avatar, EmptyState, PrimaryButton } from "./ui";
import { Icon, HeyULogo } from "./icons";
import { gradCss, timeAgo } from "./data";

export function StoriesTab() {
  const { s, setStoryView, openCamera, setProfileOpen } = useStore();
  const [composerOpen, setComposerOpen] = useState(false);
  const contacts = s.contacts.filter((c) => s.stories.some((st) => st.userId === c.id));
  const myStory = s.stories.find((st) => st.userId === "me");

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Novedades</h2>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {/* Tu estado */}
          <button onClick={() => myStory ? setStoryView({ userId: "me", index: 0 }) : setComposerOpen(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 w-[72px]">
            <div className="relative">
              <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={64} />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full grad grid place-items-center text-white border-2 border-[#0b0b16]">
                <Icon name="plus" size={13} stroke={2.6} />
              </span>
            </div>
            <span className="text-[11px] text-dim truncate w-full text-center">Tu estado</span>
          </button>

          {contacts.map((c) => {
            const st = s.stories.find((x) => x.userId === c.id)!;
            const unseen = st.items.some((i) => !s.seenStories.includes(i.id));
            return (
              <button key={c.id} onClick={() => setStoryView({ userId: c.id, index: 0 })}
                className="flex flex-col items-center gap-1.5 shrink-0 w-[72px]">
                <Avatar name={c.name} grad={c.grad} photo={c.photo} size={64} ring seen={!unseen} />
                <span className="text-[11px] truncate w-full text-center">{c.name.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mi estado actual */}
      {myStory && (
        <div className="px-4 pb-2">
          <button onClick={() => setComposerOpen(true)}
            className="w-full flex items-center gap-3 p-3.5 rounded-3xl bg-surface border border-line text-left active:scale-[.99] transition">
            <span className="w-11 h-11 rounded-full grad grid place-items-center text-white shrink-0">
              <Icon name="camera" size={20} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">Agregar a tu estado</p>
              <p className="text-xs text-dim">Texto, foto o video de 5 s. Desaparece en 24 h</p>
            </div>
            <Icon name="right" size={18} className="text-dim" />
          </button>
        </div>
      )}

      <div className="px-4 pt-2">
        <p className="text-xs font-bold text-dim uppercase tracking-wide mb-2">Recientes</p>
        {contacts.length === 0 && <EmptyState icon="status" title="Sin novedades" desc="Toca el círculo de perfil de un contacto para ver su estado cuando publique" />}
        <div className="space-y-1">
          {contacts.map((c) => {
            const st = s.stories.find((x) => x.userId === c.id)!;
            const unseen = st.items.some((i) => !s.seenStories.includes(i.id));
            return (
              <button key={c.id} onClick={() => setStoryView({ userId: c.id, index: 0 })}
                className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/5 text-left">
                <Avatar name={c.name} grad={c.grad} photo={c.photo} size={46} ring seen={!unseen} />
                <div className="min-w-0">
                  <p className="font-semibold text-sm">{c.name}</p>
                  <p className="text-xs text-dim">{timeAgo(st.items[st.items.length - 1].time)} · {st.items.length} {st.items.length === 1 ? "publicación" : "publicaciones"}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {composerOpen && <StoryComposer onClose={() => setComposerOpen(false)} />}
    </div>
  );
}

// ============ Creador de estado ============
function StoryComposer({ onClose }: { onClose: () => void }) {
  const { addStoryItem, openCamera, toast } = useStore();
  const [step, setStep] = useState<"choose" | "text" | "media">("choose");
  const [text, setText] = useState("");
  const [bgIdx, setBgIdx] = useState(0);
  const [media, setMedia] = useState<{ src: string; kind: "image" | "video" } | null>(null);
  const bgList = [
    "linear-gradient(135deg,#8b5cf6,#ec4899)",
    "linear-gradient(135deg,#22d3ee,#8b5cf6)",
    "linear-gradient(135deg,#f97316,#ec4899)",
    "linear-gradient(135deg,#22c55e,#0ea5e9)",
    "linear-gradient(135deg,#0f172a,#334155)",
  ];

  const publish = () => {
    if (media) addStoryItem({ kind: media.kind === "video" ? "video" : "image", src: media.src });
    else if (text.trim()) addStoryItem({ kind: "text", text: text.trim(), bg: bgList[bgIdx] });
    else { toast("Escribe algo o agrega una foto"); return; }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[var(--bg)] flex flex-col">
      <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10" aria-label="Cerrar">
          <Icon name="x" size={20} />
        </button>
        <p className="font-bold">Nuevo estado</p>
        <button onClick={publish} className="grad text-white text-sm font-bold px-4 py-2 rounded-full active:scale-95 transition">Publicar</button>
      </div>

      {step === "choose" && (
        <div className="flex-1 grid place-items-center p-8">
          <div className="w-full max-w-xs space-y-3">
            <div className="flex justify-center mb-6"><HeyULogo size={72} className="floaty" /></div>
            <button onClick={() => setStep("text")}
              className="w-full flex items-center gap-3 p-4 rounded-3xl bg-surface border border-line active:scale-95 transition">
              <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white"><Icon name="edit" size={22} /></span>
              <div className="text-left">
                <p className="font-semibold">Estado de texto</p>
                <p className="text-xs text-dim">Escribe con fondos de colores</p>
              </div>
            </button>
            <button onClick={() => openCamera({ mode: "photo", allowSwitch: true, maxDurationSec: 5, onCapture: (r) => { setStep("media"); setMedia({ src: r.src, kind: r.kind }); } })}
              className="w-full flex items-center gap-3 p-4 rounded-3xl bg-surface border border-line active:scale-95 transition">
              <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white"><Icon name="camera" size={22} /></span>
              <div className="text-left">
                <p className="font-semibold">Foto o video</p>
                <p className="text-xs text-dim">Video de 3 a 5 segundos máximo</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {step === "text" && (
        <div className="flex-1 flex flex-col" style={{ background: bgList[bgIdx] }}>
          <textarea
            value={text} onChange={(e) => setText(e.target.value)}
            autoFocus
            placeholder="¿Qué está pasando?"
            className="flex-1 bg-transparent outline-none text-center text-2xl font-bold px-8 py-10 placeholder:text-white/50 resize-none text-white"
          />
          <div className="flex items-center justify-center gap-2 pb-6">
            {bgList.map((bg, i) => (
              <button key={i} onClick={() => setBgIdx(i)}
                className={`w-9 h-9 rounded-full border-2 transition ${i === bgIdx ? "border-white scale-110" : "border-white/30"}`}
                style={{ background: bg }} aria-label={`Fondo ${i + 1}`} />
            ))}
          </div>
        </div>
      )}

      {step === "media" && media && (
        <div className="flex-1 grid place-items-center p-4 relative bg-black">
          {media.kind === "video"
            ? <video src={media.src} controls className="max-h-[70vh] rounded-2xl" />
            : <img src={media.src} alt="Estado" className="max-h-[70vh] rounded-2xl" />}
          <button onClick={() => { setMedia(null); setStep("choose"); }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/10 text-white text-sm font-semibold px-5 py-2.5 rounded-full">
            Descartar y elegir otro
          </button>
        </div>
      )}
    </div>
  );
}

// ============ Visor de estados ============
export function StoryViewer() {
  const { s, storyView, setStoryView, markStorySeen, sendMessage, chatOfContact, openChat, toast } = useStore();
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState("");
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const barRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!storyView) return;
    const story = s.stories.find((st) => st.userId === storyView.userId);
    const item = story?.items[storyView.index];
    if (item) markStorySeen(storyView.userId, item.id);
  }, [storyView]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!storyView || paused) return;
    const timer = window.setTimeout(() => next(), 5000);
    return () => window.clearTimeout(timer);
  }, [storyView, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pausar/reanudar el video cuando se pausa el estado
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
  }, [paused, storyView]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!storyView) return null;
  const story = s.stories.find((st) => st.userId === storyView.userId);
  if (!story || story.items.length === 0) { setStoryView(null); return null; }
  const item: StoryItem = story.items[Math.min(storyView.index, story.items.length - 1)];
  const contact = story.userId === "me" ? null : s.contacts.find((c) => c.id === story.userId);
  const name = story.userId === "me" ? (s.me.name || "Tú") : contact?.name ?? "Contacto";

  const next = () => {
    if (storyView.index < story.items.length - 1) setStoryView({ userId: storyView.userId, index: storyView.index + 1 });
    else close();
  };
  const prev = () => {
    if (storyView.index > 0) setStoryView({ userId: storyView.userId, index: storyView.index - 1 });
  };
  const close = () => setStoryView(null);

  const sendReply = () => {
    if (!reply.trim() || story.userId === "me") return;
    const chat = chatOfContact(story.userId);
    sendMessage(chat.id, { kind: "text", text: `Respondí a tu estado: ${reply.trim()}` });
    setReply("");
    toast(`Enviado a ${name.split(" ")[0]}`);
    openChat(chat.id);
    close();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      {/* Barras de progreso */}
      <div className="flex gap-1 px-3 pt-[max(env(safe-area-inset-top),12px)]">
        {story.items.map((_, i) => (
          <div key={i} className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden">
            {i < storyView.index && <div className="h-full w-full bg-white" />}
            {i === storyView.index && (
              <div ref={barRef} className="h-full bg-white" style={{ animation: paused ? "none" : "storybar 5s linear forwards", width: paused ? "100%" : undefined }} />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2.5 px-3 py-2.5">
        {story.userId === "me"
          ? <Avatar name={name} grad={s.me.grad} photo={s.me.photo} size={34} />
          : <Avatar name={name} grad={contact?.grad ?? ["#8b5cf6", "#ec4899"]} photo={contact?.photo} size={34} />}
        <div className="flex-1">
          <p className="text-white font-semibold text-sm">{name}</p>
          <p className="text-white/60 text-[11px]">{timeAgo(item.time)}</p>
        </div>
        <button onClick={() => setPaused((p) => !p)} className="p-2 text-white/80" aria-label={paused ? "Reproducir" : "Pausar"}>
          <Icon name={paused ? "play" : "radio"} size={18} fill={paused} />
        </button>
        <button onClick={close} className="p-2 text-white/80" aria-label="Cerrar">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden" onClick={() => setPaused((p) => !p)}>
        {item.kind === "video" || (item.src?.startsWith("data:video") ?? false) ? (
          <video
            ref={videoRef}
            src={item.src}
            className="absolute inset-0 w-full h-full object-contain"
            autoPlay playsInline muted
            onEnded={next}
            onPlaying={(e) => { e.currentTarget.muted = false; }}
            onTimeUpdate={(e) => { if (e.currentTarget.currentTime >= 5) next(); }}
          />
        ) : item.kind === "image" && item.src ? (
          <img src={item.src} alt="Estado" className="absolute inset-0 w-full h-full object-contain" />
        ) : (
          <div className="absolute inset-0 grid place-items-center px-10 text-center" style={{ background: item.bg ?? gradCss(["#8b5cf6", "#ec4899"]) }}>
            <p className="text-white text-3xl font-bold leading-snug">{item.text}</p>
          </div>
        )}
        <button className="absolute left-0 top-0 bottom-16 w-1/3" onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Anterior" />
        <button className="absolute right-0 top-0 bottom-16 w-1/3" onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Siguiente" />
      </div>

      {story.userId !== "me" ? (
        <div className="flex items-center gap-2 px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-3">
          <div className="flex-1 flex items-center bg-white/10 border border-white/20 rounded-full px-4">
            <input
              value={reply} onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") sendReply(); }}
              placeholder={`Responder a ${name.split(" ")[0]}...`}
              className="flex-1 bg-transparent outline-none text-sm py-3 text-white placeholder:text-white/50"
            />
          </div>
          <button
            onClick={() => { setLiked((l) => ({ ...l, [item.id]: !l[item.id] })); }}
            className="p-3" aria-label="Me gusta">
            <Icon name="heart" size={24} fill={!!liked[item.id]} className={liked[item.id] ? "text-rose-500" : "text-white"} />
          </button>
          <button onClick={sendReply} className="grad w-11 h-11 rounded-full grid place-items-center text-white" aria-label="Enviar">
            <Icon name="send" size={18} />
          </button>
        </div>
      ) : (
        <div className="px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-3 text-center text-white/50 text-xs">
          Solo tú puedes ver tus estados en esta demo. Publica más desde el botón de la cámara.
        </div>
      )}
    </div>
  );
}
