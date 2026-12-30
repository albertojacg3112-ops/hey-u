// Módulo de Chats: lista, conversación, adjuntos reales (Storage), ubicación
// en vivo, notas de voz, tarjetas de pedido oficial y preview de enlaces
"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import type { Chat, Contact, ID, Message, Order } from "./types";
import { Avatar, AdCard, EmptyState, GroupAvatar, IconButton, MapPreview, Modal, Sheet, useEscape } from "./ui";
import { Icon, HeyUBubble } from "./icons";
import { dayLabel, fmtClock, fmtDayTime, fileSizeStr, gradCss, money, timeAgo } from "./data";
import { WALLPAPERS, chatStyleClass } from "./theme";
import { ContactInfo, GroupInfo } from "./contact-info";
import { InviteModal, inviteText, smsHref } from "./invite";
import { uploadMediaFile, uploadRecordedBlob } from "./storage";
import { MImg, MVideo, MAudio, MFileLink } from "./media-view";
import { STICKERS } from "./stickers";
import { PLATFORM_UID, subscribeOrderDoc, sendAvisoVerificacion, markAvisoEntendido, adsFor, subscribeAds, type AdDoc } from "./cloud";
import { ORDER_STATUS_TEXT } from "./commerce";
import { RichTextWithPreview } from "./link-preview";
import { ConfirmSheet, EditSheet, EditedTag, useLongPress } from "./actions";
import { MyStickersGrid, StickerStore, StickerStudio, type PackItem } from "./sticker-studio";
import { DiscoverModal } from "./discover";

function lastTime(chat: Chat): number {
  return chat.lastTime ?? chat.messages[chat.messages.length - 1]?.time ?? 0;
}

// ============ Lista de chats ============
export function ChatList() {
  const { s, openChat, openChatId, setStoryView } = useStore();
  const [query, setQuery] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  // Publicidad destinada a Wyless (o a todas las secciones)
  const [allAds, setAllAds] = useState<AdDoc[]>([]);
  useEffect(() => subscribeAds(setAllAds), []);
  const adWyless = adsFor(allAds, "wyless")[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...s.chats].sort((a, b) => lastTime(b) - lastTime(a));
    if (!q) return list;
    return list.filter((c) => {
      const title = c.type === "group" ? c.name ?? "" : c.members[0] === PLATFORM_UID ? "Hey U! Oficial" : s.contacts.find((x) => x.id === c.members[0])?.name ?? "";
      const inMsgs = c.messages.some((m) => m.text?.toLowerCase().includes(q));
      return title.toLowerCase().includes(q) || inMsgs;
    });
  }, [s.chats, s.contacts, query]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 bg-surface rounded-2xl px-3.5 py-2.5 border border-line">
          <Icon name="search" size={18} className="text-dim" />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar chats o mensajes"
            className="bg-transparent outline-none text-sm w-full placeholder:text-dim"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-28">
        {filtered.length === 0 && (
          <div className="px-4">
            <div className="rounded-3xl border border-line bg-surface p-5">
              <EmptyState icon="chat" title="Sin chats todavía" desc="Invita a tus amigos: cuando entren con tu enlace quedarán conectados y aparecerán aquí" />
              <button onClick={() => setInviteOpen(true)}
                className="grad w-full text-white font-semibold rounded-2xl py-3 flex items-center justify-center gap-2 active:scale-[.98] transition">
                <Icon name="users" size={17} /> Invitar amigos
              </button>
            </div>
          </div>
        )}
        {filtered.map((chat, i) => {
          const last = chat.messages[chat.messages.length - 1];
          const title = chat.type === "group" ? chat.name ?? "Grupo" : chat.members[0] === PLATFORM_UID ? "Hey U! Oficial" : s.contacts.find((c) => c.id === chat.members[0])?.name ?? "Chat";
          const contact = chat.type === "dm" ? s.contacts.find((c) => c.id === chat.members[0]) : undefined;
          const online = chat.type === "dm" && contact?.online;
          const active = chat.id === openChatId;
          const st = contact ? s.stories.find((x) => x.userId === contact.id) : undefined;
          const stUnseen = st ? st.items.some((i) => !s.seenStories.includes(i.id)) : false;
          return (
            <React.Fragment key={chat.id}>
              <button onClick={() => openChat(chat.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition ${active ? "bg-white/5" : "hover:bg-white/5"}`}>
                {chat.type === "dm" ? (
                  <span
                    onClick={(e) => { if (st) { e.stopPropagation(); setStoryView({ userId: contact!.id, index: 0 }); } }}
                    className={st ? "cursor-pointer" : ""}
                    role={st ? "button" : undefined}
                    aria-label={st ? `Ver estado de ${title}` : undefined}
                  >
                    <Avatar name={title} grad={contact?.grad ?? ["#8b5cf6", "#ec4899"]} photo={contact?.photo} size={48}
                      ring={!!st} seen={st ? !stUnseen : undefined} />
                  </span>
                ) : (
                  <GroupAvatar name={title} grad={["#8b5cf6", "#22d3ee"]} size={48} />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold truncate">{title}</span>
                    {online && <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />}
                  </div>
                  <div className="flex items-center gap-1 text-sm text-dim">
                    <PreviewText chat={chat} />
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-xs text-dim">{last ? fmtDayTime(last.time) : chat.lastTime ? fmtDayTime(chat.lastTime) : ""}</span>
                  {chat.unread > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-white grid place-items-center" style={{ background: "var(--accent)" }}>
                      {chat.unread}
                    </span>
                  )}
                </div>
              </button>
              {/* Publicidad destinada a Wyless: aparece entre los chats */}
              {i === 4 && adWyless && <div className="px-4 pb-1"><AdCard ad={adWyless} /></div>}
            </React.Fragment>
          );
        })}
      </div>

      <div className="absolute bottom-[86px] right-4 flex flex-col items-end gap-3 z-20">
        <button onClick={() => setGroupOpen(true)}
          className="w-12 h-12 rounded-full bg-surface border border-line grid place-items-center shadow-xl active:scale-95 transition"
          aria-label="Nuevo grupo" title="Nuevo grupo">
          <Icon name="users" size={19} />
        </button>
        <button onClick={() => setNewChatOpen(true)}
          className="active:scale-90 transition drop-shadow-2xl"
          aria-label="Nuevo chat" title="Nuevo chat">
          <HeyUBubble size={62} />
        </button>
      </div>

      <NewChatSheet open={newChatOpen} onClose={() => setNewChatOpen(false)}
        onOpenGroup={() => { setNewChatOpen(false); setGroupOpen(true); }}
        onOpenInvite={() => { setNewChatOpen(false); setInviteOpen(true); }}
        onOpenDiscover={() => { setNewChatOpen(false); setDiscoverOpen(true); }} />
      <GroupCreator open={groupOpen} onClose={() => setGroupOpen(false)} />
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      {discoverOpen && <DiscoverModal onClose={() => setDiscoverOpen(false)} />}
    </div>
  );
}

function PreviewText({ chat }: { chat: Chat }) {
  const { s, authUid } = useStore();
  const last = chat.messages[chat.messages.length - 1];
  if (!last) {
    if (chat.lastText) return <span className="truncate">{chat.lastText}</span>;
    return <span className="truncate">Escribe tu primer mensaje</span>;
  }
  const prefix = chat.type === "group"
    ? `${s.contacts.find((c) => c.id === last.from)?.name?.split(" ")[0] ?? (last.from === authUid ? "Tú" : "Miembro")}: `
    : "";
  const byKind: Record<string, string> = {
    image: "Foto", video: "Video", audio: "Nota de voz", file: "Archivo",
    location: "Ubicación", contact: "Contacto", link: "Enlace", product: "Producto", system: "Aviso",
  };
  const text = last.kind === "text" ? last.text ?? "" : byKind[last.kind] ?? last.kind;
  return (
    <>
      {last.from === authUid && <Icon name="checkCheck" size={13} className={last.status === "read" ? "text-sky-400 shrink-0" : "shrink-0"} />}
      <span className="truncate">{prefix}{text}</span>
    </>
  );
}

// ============ Seleccionar contacto para nuevo chat ============
function NewChatSheet({ open, onClose, onOpenGroup, onOpenInvite, onOpenDiscover }: { open: boolean; onClose: () => void; onOpenGroup: () => void; onOpenInvite: () => void; onOpenDiscover: () => void }) {
  const { s, toast } = useStore();
  const contacts = s.contacts;
  const withoutApp = contacts.filter((c) => !c.onHeyU);
  const withApp = contacts.filter((c) => c.onHeyU);
  const invite = (c: Contact) => {
    try { window.open(smsHref(c.phone ?? "", inviteText(c.name.split(" ")[0])), "_self"); } catch { /* no soportado */ }
    toast(`Invitación por SMS lista para ${c.name.split(" ")[0]}`);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Nuevo chat">
      <button onClick={onOpenInvite} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
        <span className="w-11 h-11 rounded-full grid place-items-center text-white shrink-0" style={{ background: "var(--accent)" }}><Icon name="share" size={20} /></span>
        <span className="min-w-0">
          <span className="block font-semibold">Invitar amigos a Hey U!</span>
          <span className="block text-xs text-dim">Lee tu agenda y mándales el enlace por SMS o mensajería</span>
        </span>
      </button>
      <button onClick={onOpenGroup} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
        <span className="w-11 h-11 rounded-full grad grid place-items-center text-white"><Icon name="users" size={20} /></span>
        <span className="font-semibold">Crear un grupo nuevo</span>
      </button>
      <button onClick={onOpenDiscover} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
        <span className="w-11 h-11 rounded-full grid place-items-center text-white shrink-0" style={{ background: "linear-gradient(135deg, #f43f5e, #ec4899)" }}><Icon name="users" size={20} /></span>
        <span className="min-w-0">
          <span className="block font-semibold">Flint · Conocer gente</span>
          <span className="block text-xs text-dim">Tarjetas de personas: si les gustan mutuamente, chatean</span>
        </span>
        <span className="ml-auto text-[10px] font-bold text-rose-400">Nuevo</span>
      </button>
      {withoutApp.length > 0 && (
        <div className="bg-surface2 border border-line rounded-3xl p-3 mt-1 mb-2">
          <p className="text-xs font-bold text-dim uppercase tracking-wide mb-1.5 px-1">Contactos sin Hey U! · invítalos por SMS</p>
          {withoutApp.map((c) => (
            <div key={c.id} className="flex items-center gap-3 p-2">
              <Avatar name={c.name} grad={c.grad} photo={c.photo} size={38} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{c.name}</p>
                <p className="text-[11px] text-dim truncate">{c.phone ?? "Móvil"}</p>
              </div>
              <button onClick={() => invite(c)}
                className="text-xs font-bold rounded-full px-3 py-1.5 text-white shrink-0 active:scale-95 transition"
                style={{ background: "var(--accent)" }}>
                Invitar
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs font-bold text-dim uppercase tracking-wide mt-3 mb-1 px-3">Tus amigos en Hey U!</p>
      {withApp.length === 0 && <p className="text-xs text-dim px-3 pb-2">Aún no tienes amigos conectados. Invita a tu banda arriba; quedarán listos aquí para chatear.</p>}
      {withApp.map((c) => <ContactRow key={c.id} contact={c} onSelect={onClose} />)}
    </Sheet>
  );
}

function ContactRow({ contact, onSelect }: { contact: Contact; onSelect: () => void }) {
  const { chatOfContact, openChat } = useStore();
  const click = () => {
    const chat = chatOfContact(contact.id);
    openChat(chat.id);
    onSelect();
  };
  return (
    <button onClick={click} className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
      <span className="relative">
        <Avatar name={contact.name} grad={contact.grad} photo={contact.photo} size={44} />
        {contact.online && <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[var(--bg)]" />}
      </span>
      <div className="min-w-0">
        <p className="font-semibold truncate">{contact.name}</p>
        <p className="text-xs text-dim truncate">{contact.online ? "en línea" : contact.bio ?? contact.handle}</p>
      </div>
    </button>
  );
}

// ============ Crear grupo ============
function GroupCreator({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, createGroup, openChat, toast } = useStore();
  const [name, setName] = useState("");
  const [sel, setSel] = useState<ID[]>([]);
  const [busy, setBusy] = useState(false);
  const contacts = s.contacts.filter((c) => c.onHeyU);
  const close = () => { setName(""); setSel([]); onClose(); };
  const create = async () => {
    if (!name.trim() || sel.length === 0 || busy) return;
    setBusy(true);
    try {
      const id = await createGroup(name.trim(), sel);
      if (id) { openChat(id); close(); }
    } catch {
      toast("No se pudo crear el grupo");
    }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={close} title="Crear grupo">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-14 h-14 rounded-full grid place-items-center text-white text-xl font-bold shrink-0" style={{ background: gradCss(["#8b5cf6", "#22d3ee"]) }}>
          {name.trim() ? name.trim()[0].toUpperCase() : "G"}
        </div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del grupo"
          className="flex-1 bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm" />
      </div>
      <p className="text-xs font-bold text-dim uppercase tracking-wide mb-1">Agrega participantes</p>
      <div className="max-h-56 overflow-y-auto -mx-2">
        {contacts.map((c) => (
          <button key={c.id} onClick={() => setSel((v) => v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id])}
            className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/5 text-left">
            <Avatar name={c.name} grad={c.grad} photo={c.photo} size={40} />
            <span className="flex-1 font-medium text-sm truncate">{c.name}</span>
            <span className={`w-[22px] h-[22px] rounded-full border-2 grid place-items-center shrink-0 ${sel.includes(c.id) ? "border-transparent" : "border-white/30"}`}
              style={sel.includes(c.id) ? { background: "var(--accent)" } : undefined}>
              {sel.includes(c.id) && <Icon name="check" size={12} stroke={3} />}
            </span>
          </button>
        ))}
      </div>
      <button onClick={() => void create()} disabled={!name.trim() || sel.length === 0 || busy}
        className="grad w-full text-white font-semibold rounded-2xl py-3 mt-4 disabled:opacity-40">
        {busy ? "Creando…" : `Crear grupo con ${sel.length} ${sel.length === 1 ? "participante" : "participantes"}`}
      </button>
      {contacts.length === 0 && <p className="text-[11px] text-dim mt-2 text-center">Necesitas amigos conectados para crear un grupo. Invítalos primero.</p>}
    </Modal>
  );
}

// ============ Vista de conversación ============
export function ChatView({ chatId }: { chatId: ID }) {
  const { s, authUid, openChat, contactById, chatTitle, sendMessage, markRead, reactMsg, deleteMsg, editMsg, setCall, openCamera, toast, starMsg, unblockContact, blockContact } = useStore();
  const chat = s.chats.find((c) => c.id === chatId);
  const [input, setInput] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState<"emojis" | "stickers" | "mis" | "tienda">("emojis");
  const [studioOpen, setStudioOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [uploading, setUploading] = useState<string | null>(null);
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [lightbox, setLightbox] = useState<Message | null>(null);
  const [menuMsg, setMenuMsg] = useState<Message | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const recChunks = useRef<Blob[]>([]);
  const recSecRef = useRef(0);
  useEscape(() => openChat(null), true);

  const isDm = chat?.type === "dm";
  const other = isDm ? contactById(chat.members[0]) : undefined;

  useEffect(() => { if (chat) markRead(chat.id); }, [chat?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat?.messages.length]);
  useEffect(() => { recSecRef.current = recSec; }, [recSec]);

  if (!chat) return null;
  const title = chatTitle(chat);
  const isBlocked = isDm && other ? s.blocked.includes(other.id) : false;
  const wallpaper = WALLPAPERS.find((w) => w.id === s.prefs.wallpaper);

  const send = () => {
    const text = input.trim();
    if (!text || isBlocked) return;
    sendMessage(chat.id, { kind: "text", text });
    setInput("");
    setEmojiOpen(false);
  };

  const sendSticker = async (url: string) => {
    if (isBlocked) return;
    await sendMessage(chat.id, { kind: "sticker", media: url });
    setEmojiOpen(false);
  };

  // Sticker propio o comprado: de imagen va como medio; de emoji va como texto grande
  const sendPackItem = async (item: PackItem) => {
    if (isBlocked) return;
    if (item.kind === "emoji" && item.emoji) {
      await sendMessage(chat.id, { kind: "sticker", text: item.emoji });
    } else if (item.media) {
      await sendMessage(chat.id, { kind: "sticker", media: item.media });
    }
    setEmojiOpen(false);
  };

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recChunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) recChunks.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunks.current, { type: "audio/webm" });
        setVoiceUploading(true);
        try {
          // Sube la nota de voz real a Firebase Storage
          const myUid = authUid ?? "anon";
          const url = await uploadRecordedBlob(myUid, blob, "audio");
          await sendMessage(chat.id, { kind: "audio", media: url, durationSec: recSecRef.current });
        } catch {
          toast("No se pudo subir la nota de voz; revisa tu conexión");
        }
        setVoiceUploading(false);
      };
      rec.start(250);
      recRef.current = rec;
      setRecording(true);
      setRecSec(0);
    } catch { toast("No se pudo acceder al micrófono"); }
  };

  const stopRec = (sendIt: boolean) => {
    const rec = recRef.current;
    if (!rec) return;
    if (!sendIt) rec.onstop = () => { rec.stream.getTracks().forEach((t) => t.stop()); };
    rec.stop();
    recRef.current = null;
    setRecording(false);
  };

  useEffect(() => {
    if (!recording) return;
    const iv = window.setInterval(() => setRecSec((x) => x + 1), 1000);
    return () => window.clearInterval(iv);
  }, [recording]);

  const sendMediaFile = async (file: File) => {
    if (!authUid) return;
    setUploading("Subiendo…");
    try {
      const res = await uploadMediaFile(authUid, file, (pct) => setUploading(`${pct}%`));
      if (res.kind === "video") await sendMessage(chat.id, { kind: "video", media: res.url });
      else if (res.kind === "image") await sendMessage(chat.id, { kind: "image", media: res.url });
      else await sendMessage(chat.id, { kind: "file", file: { name: file.name, size: fileSizeStr(file.size), mime: file.type }, media: res.url });
    } catch (e: any) {
      toast(e?.message ?? "No se pudo subir el archivo");
    }
    setUploading(null);
  };

  // El menú solo muestra Editar/Eliminar si el mensaje es tuyo
  const menuMine = !!menuMsg && (menuMsg.from === authUid || (menuMsg.from === "me" && !authUid));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      {/* Encabezado */}
      <div className="glass border-b border-line flex items-center gap-1 px-2 pt-[max(env(safe-area-inset-top),10px)] pb-2 z-10">
        <IconButton name="left" onClick={() => openChat(null)} label="Volver" />
        <button onClick={() => setInfoOpen(true)} className="flex items-center gap-2.5 flex-1 min-w-0 text-left" aria-label="Ver información del contacto">
          {isDm
            ? <Avatar name={title} grad={other?.grad ?? ["#8b5cf6", "#ec4899"]} photo={other?.photo} size={38} />
            : <GroupAvatar name={title} grad={["#8b5cf6", "#22d3ee"]} size={38} />}
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">{title}</p>
            {isDm && other?.online ? (
              <p className="text-[11px] text-emerald-400 truncate">En línea</p>
            ) : (
              <p className="text-[11px] text-dim truncate">
                {isDm
                  ? `Visto ${other?.lastSeenMin ? timeAgo(Date.now() - other.lastSeenMin * 60000) : "hace un rato"}`
                  : `${chat.members.length + 1} participantes`}
              </p>
            )}
          </div>
        </button>
        <IconButton name="phone" onClick={() => setCall({ peerId: chat.id, peerKind: chat.type === "group" ? "group" : "contact", kind: "audio", direction: "out", phase: "outgoing", startedAt: Date.now() })} label="Llamada" />
        <IconButton name="video" onClick={() => setCall({ peerId: chat.id, peerKind: chat.type === "group" ? "group" : "contact", kind: "video", direction: "out", phase: "outgoing", startedAt: Date.now(), participants: chat.type === "group" ? chat.members : undefined })} label="Videollamada" />
        <IconButton name="more" onClick={() => setInfoOpen(true)} label="Más" />
      </div>

      {/* Mensajes */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1"
        style={wallpaper && wallpaper.css !== "none" ? { backgroundImage: wallpaper.css, backgroundSize: wallpaper.id === "diagonal" ? undefined : "22px 22px" } : undefined}>
        {(uploading || voiceUploading) && (
          <div className="flex justify-center py-1">
            <span className="text-[11px] font-semibold text-white bg-white/10 rounded-full px-3 py-1.5 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
              {uploading ? `Subiendo ${uploading}` : "Subiendo nota de voz…"}
            </span>
          </div>
        )}
        {isBlocked && (
          <div className="flex justify-center py-2">
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl px-4 py-2.5 text-center max-w-[85%]">
              <p className="text-xs text-rose-300 font-semibold">Bloqueaste a {title}. No puede enviarte mensajes.</p>
              <button onClick={() => other && unblockContact(other.id)} className="text-xs font-bold mt-1 underline" style={{ color: "var(--accent)" }}>Desbloquear</button>
            </div>
          </div>
        )}
        {chat.messages.map((m, i) => {
          const prev = chat.messages[i - 1];
          const showDay = !prev || dayLabel(prev.time) !== dayLabel(m.time);
          return (
            <React.Fragment key={m.id}>
              {showDay && (
                <div className="flex justify-center py-2">
                  <span className="text-[11px] text-dim bg-white/5 rounded-full px-3 py-1">{dayLabel(m.time)}</span>
                </div>
              )}
              <MessageBubble msg={m} chat={chat} onOpenLightbox={setLightbox} onLongPress={setMenuMsg} />
            </React.Fragment>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Selector de emojis y stickers */}
      {emojiOpen && (
        <div className="glass border-t border-line px-3 py-2">
          <div className="flex gap-4 mb-1.5">
            <button onClick={() => setEmojiTab("emojis")} className={`text-[13px] font-bold pb-1 ${emojiTab === "emojis" ? "text-white border-b-2" : "text-dim"}`} style={emojiTab === "emojis" ? { borderColor: "var(--accent)" } : undefined}>Emojis</button>
            <button onClick={() => setEmojiTab("stickers")} className={`text-[13px] font-bold pb-1 ${emojiTab === "stickers" ? "text-white border-b-2" : "text-dim"}`} style={emojiTab === "stickers" ? { borderColor: "var(--accent)" } : undefined}>Stickers</button>
            <button onClick={() => setEmojiTab("mis")} className={`text-[13px] font-bold pb-1 ${emojiTab === "mis" ? "text-white border-b-2" : "text-dim"}`} style={emojiTab === "mis" ? { borderColor: "var(--accent)" } : undefined}>Mis packs</button>
            <button onClick={() => setEmojiTab("tienda")} className={`text-[13px] font-bold pb-1 ${emojiTab === "tienda" ? "text-white border-b-2" : "text-dim"}`} style={emojiTab === "tienda" ? { borderColor: "var(--accent)" } : undefined}>Tienda</button>
          </div>
          {emojiTab === "emojis" ? (
            <div className="flex flex-wrap gap-1 max-h-40 overflow-y-auto no-scrollbar">
              {["😀", "😂", "🥲", "😍", "🤯", "😎", "🥳", "😜", "🤗", "🤔", "😴", "🥺", "😢", "😡", "👍", "👏", "🙌", "💪", "🫶", "🙏", "🔥", "✨", "⭐", "🎉", "🎂", "🍕", "☕", "🎵", "⚽", "❤️", "💔", "💕", "😭", "🤩", "🤝", "🍿"].map((e) => (
                <button key={e} onClick={() => setInput((v) => v + e)} className="w-10 h-10 rounded-full text-xl hover:bg-white/10 active:scale-90 transition">{e}</button>
              ))}
            </div>
          ) : emojiTab === "stickers" ? (
            <div className="grid grid-cols-5 gap-2 max-h-40 overflow-y-auto no-scrollbar">
              {STICKERS.map((st) => (
                <button key={st.id} onClick={() => void sendSticker(st.url)} title={st.label}
                  className="rounded-2xl bg-white/5 hover:bg-white/10 active:scale-90 transition p-1.5 aspect-square">
                  <img src={st.url} alt={st.label} className="w-full h-full object-contain" loading="lazy" />
                </button>
              ))}
            </div>
          ) : emojiTab === "mis" ? (
            <div className="max-h-44 overflow-y-auto no-scrollbar">
              <MyStickersGrid onSend={(item) => void sendPackItem(item)} onCreate={() => setStudioOpen(true)} />
            </div>
          ) : (
            <div className="max-h-44 overflow-y-auto no-scrollbar">
              <StickerStore compact />
            </div>
          )}
        </div>
      )}

      {/* Barra de entrada */}
      <div className="glass border-t border-line px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)]">
        {recording ? (
          <div className="flex items-center gap-2 bg-surface2 rounded-3xl px-4 py-3">
            <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-semibold tabular-nums">{fmtClock(recSec)}</span>
            <div className="flex-1 flex items-end gap-[3px] h-6 overflow-hidden">
              {Array.from({ length: 28 }).map((_, i) => (
                <span key={i} className="w-[3px] rounded-full" style={{ background: "var(--accent)", height: `${6 + Math.abs(Math.sin((i + recSec) * 1.3)) * 18}px` }} />
              ))}
            </div>
            <IconButton name="trash" onClick={() => stopRec(false)} label="Cancelar" />
            <button onClick={() => stopRec(true)} className="grad w-11 h-11 rounded-full grid place-items-center text-white" aria-label="Enviar nota de voz">
              <Icon name="send" size={18} />
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-1.5">
            <IconButton name="clip" onClick={() => setAttachOpen(true)} label="Adjuntar" />
            <div className="flex-1 bg-surface border border-line rounded-3xl px-4 flex items-end">
              <textarea
                value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                placeholder="Escribe un mensaje"
                className="flex-1 bg-transparent outline-none py-3 text-sm resize-none max-h-28 placeholder:text-dim"
              />
              <IconButton name="smile" onClick={() => setEmojiOpen((v) => !v)} label="Emojis" />
            </div>
            {input.trim()
              ? <button onClick={send} disabled={isBlocked} className="grad w-11 h-11 rounded-full grid place-items-center text-white shrink-0 active:scale-90 transition disabled:opacity-40" aria-label="Enviar"><Icon name="send" size={18} /></button>
              : <button onClick={startRec} disabled={isBlocked} className="grad w-11 h-11 rounded-full grid place-items-center text-white shrink-0 active:scale-90 transition disabled:opacity-40" aria-label="Nota de voz"><Icon name="mic" size={18} /></button>}
          </div>
        )}
      </div>

      <AttachmentSheet open={attachOpen} onClose={() => setAttachOpen(false)} chatId={chat.id} onOpenLocation={() => { setAttachOpen(false); setLocOpen(true); }} />
      <LocationSheet open={locOpen} onClose={() => setLocOpen(false)} chatId={chat.id} />

      {/* Información del contacto o del grupo (al tocar el nombre) */}
      {infoOpen && isDm && other && <ContactInfo contactId={other.id} onClose={() => setInfoOpen(false)} />}
      {infoOpen && !isDm && <GroupInfo chatId={chat.id} onClose={() => setInfoOpen(false)} />}

      {/* Visor de medios */}
      {lightbox && (
        <div className="fixed inset-0 z-[75] bg-black/95 flex flex-col" onClick={() => setLightbox(null)}>
          <div className="flex items-center justify-between p-3 pt-[max(env(safe-area-inset-top),12px)]">
            <span className="text-white/80 text-sm">{lightbox.kind === "video" ? "Video" : "Foto"}</span>
            <IconButton name="x" onClick={() => setLightbox(null)} className="text-white" label="Cerrar" />
          </div>
          <div className="flex-1 grid place-items-center p-4" onClick={(e) => e.stopPropagation()}>
            {lightbox.kind === "video"
              ? <MVideo src={lightbox.media} controls autoPlay playsInline className="max-w-full max-h-full rounded-2xl" />
              : <MImg src={lightbox.media} alt="Adjunto" className="max-w-full max-h-full rounded-2xl" />}
          </div>
          <div className="p-4" />
        </div>
      )}

      {/* Reacciones y acciones */}
      {menuMsg && (
        <div className="fixed inset-0 z-[75] bg-black/50 flex items-end justify-center pb-40" onClick={() => setMenuMsg(null)}>
          <div className="popin w-full max-w-sm mx-4 bg-surface border border-line rounded-3xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex gap-1 justify-center mt-3 mx-3">
              {["👍", "❤️", "😂", "😮", "😢", "🎉"].map((e) => (
                <button key={e} onClick={() => { reactMsg(chat.id, menuMsg.id, e); setMenuMsg(null); }}
                  className="w-11 h-11 rounded-full text-2xl hover:bg-white/10 active:scale-90 transition">{e}</button>
              ))}
            </div>
            <div className="p-3">
              <button onClick={() => { starMsg(chat.id, menuMsg); setMenuMsg(null); }}
                className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
                <Icon name="star" size={17} className="text-dim" />
                <span className="text-sm font-medium">Destacar mensaje</span>
              </button>
              <button onClick={() => { if (menuMsg.text) { navigator.clipboard?.writeText(menuMsg.text).catch(() => {}); toast("Texto copiado"); } setMenuMsg(null); }}
                className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
                <Icon name="copy" size={17} className="text-dim" />
                <span className="text-sm font-medium">Copiar texto</span>
              </button>
              {menuMine && menuMsg.text && menuMsg.kind === "text" && (
                <button onClick={() => { setEditingMsg(menuMsg); setMenuMsg(null); }}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
                  <Icon name="edit" size={17} className="text-dim" />
                  <span className="text-sm font-medium">Editar mensaje</span>
                </button>
              )}
              {menuMine && (
                <button onClick={() => { setConfirmMsg(menuMsg); setMenuMsg(null); }}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-rose-500/5 text-left">
                  <Icon name="trash" size={17} className="text-rose-400" />
                  <span className="text-sm font-medium text-rose-400">Eliminar</span>
                </button>
              )}
              {chat.type === "dm" && other && !s.blocked.includes(other.id) && (
                <button onClick={() => { blockContact(other.id); setMenuMsg(null); }}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-rose-500/5 text-left">
                  <Icon name="ban" size={17} className="text-rose-400" />
                  <span className="text-sm font-medium text-rose-400">Bloquear a {other.name.split(" ")[0]}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmación de borrado y editor de mensaje */}
      <ConfirmSheet
        open={!!confirmMsg}
        onClose={() => setConfirmMsg(null)}
        onConfirm={() => { if (confirmMsg) deleteMsg(chat.id, confirmMsg.id); setConfirmMsg(null); }}
        label={confirmMsg?.text ? `el mensaje "${confirmMsg.text.slice(0, 40)}"` : "este mensaje y su archivo"}
      />
      <EditSheet
        open={!!editingMsg}
        onClose={() => setEditingMsg(null)}
        initial={editingMsg?.text ?? ""}
        title="Editar mensaje"
        onSave={async (text) => { if (editingMsg) await editMsg(chat.id, editingMsg.id, text); }}
      />

      {/* Estudio de stickers propios */}
      <StickerStudio open={studioOpen} onClose={() => setStudioOpen(false)} />
    </div>
  );
}

function StatusTicks({ msg, mine }: { msg: Message; mine: boolean }) {
  if (!mine) return null;
  return <Icon name="checkCheck" size={13} className={msg.status === "read" ? "text-sky-400 shrink-0" : "opacity-70 shrink-0"} />;
}

// ============ Tarjeta oficial de pedido (Hey U! Shop) ============
// Muestra los detalles de pago de la plataforma y el estado REAL del
// pedido, sincronizado en vivo desde la colección `orders`.
function OrderMessageCard({ snap, text }: { snap?: Message["order"]; text?: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => {
    if (!snap?.orderId) return;
    return subscribeOrderDoc(snap.orderId, setOrder);
  }, [snap?.orderId]);
  const status = order?.status ?? snap?.status ?? "pendiente_pago";
  const total = order?.total ?? snap?.total ?? 0;
  const folio = (order?.id ?? snap?.orderId ?? "").slice(0, 8).toUpperCase();
  return (
    <div className="w-[250px] rounded-2xl overflow-hidden border border-blue-500/40 bg-[#0e1630]">
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: "#2563eb" }}>
        <span className="w-7 h-7 rounded-full bg-white/20 grid place-items-center text-white"><Icon name="cart" size={15} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-bold text-white">Hey U! Shop</p>
          <p className="text-[10px] text-white/80">Pedido #{folio} · {ORDER_STATUS_TEXT[status] ?? status}</p>
        </div>
      </div>
      <div className="p-3">
        {(order?.productImage || snap?.productImage) && (
          <MImg src={order?.productImage ?? snap?.productImage} alt={order?.productTitle ?? snap?.productTitle}
            className="w-full h-20 object-cover rounded-xl mb-2" />
        )}
        <p className="text-[13px] font-semibold leading-snug">{order?.productTitle ?? snap?.productTitle}</p>
        <p className="text-[15px] font-bold mt-0.5" style={{ color: "#60a5fa" }}>{money(total)} <span className="text-[10px] text-dim font-medium">MXN</span></p>
        {status === "pendiente_pago" && text && (
          <p className="text-[11px] text-ink/75 mt-2 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">{text}</p>
        )}
        <p className="text-[10px] text-dim mt-2">El pago se hace a la cuenta oficial de Hey U!; la plataforma le transfiere al vendedor cuando confirmas la entrega.</p>
      </div>
    </div>
  );
}

// Tarjeta del aviso de moderación: llega al chat oficial de Hey U! cuando
// el administrador elimina una publicación que rompe las reglas. El autor
// puede pedir una segunda revisión con un toque.
function AvisoMessageCard({ msg, chatId }: { msg: Message; chatId: ID }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  const pedir = async () => {
    if (!msg.revId) { toast("Este aviso ya no tiene publicación asociada"); return; }
    setBusy(true);
    try {
      await sendAvisoVerificacion(msg.revId, chatId, msg.id);
      toast("Solicitud enviada: revisaremos tu publicación");
    } catch { toast("No se pudo enviar la solicitud"); }
    setBusy(false);
  };
  const entender = async () => {
    setBusy(true);
    await markAvisoEntendido(chatId, msg.id);
    setBusy(false);
  };
  const estado = msg.avisoEstado ?? "nuevo";
  return (
    <div className="w-[290px] rounded-2xl overflow-hidden border border-amber-500/40 bg-amber-500/10">
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: "#b45309" }}>
        <span className="w-7 h-7 rounded-full bg-white/20 grid place-items-center text-white"><Icon name="bell" size={15} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-bold text-white">Aviso de Hey U!</p>
          <p className="text-[10px] text-white/80">Revisión de publicaciones</p>
        </div>
      </div>
      <div className="p-3">
        <p className="text-[13px] font-semibold leading-snug">{msg.motivo || "Tu publicación rompe las reglas de la comunidad"}</p>
        {msg.label && <p className="text-[11px] text-dim mt-1">Sección: {msg.label}</p>}
        {msg.text && <p className="text-[11px] text-dim mt-1 line-clamp-3">"{msg.text}"</p>}
        {estado === "nuevo" && (
          <div className="space-y-1.5 mt-3">
            <button onClick={pedir} disabled={busy}
              className="w-full grad text-white text-xs font-bold rounded-xl py-2.5 disabled:opacity-60">
              Enviar a verificación
            </button>
            <button onClick={entender} disabled={busy}
              className="w-full text-[11px] font-bold text-dim rounded-xl py-1.5 hover:bg-white/5">
              Entendido, no pido revisión
            </button>
          </div>
        )}
        {estado === "en_verificacion" && <p className="text-[11px] text-amber-300 font-bold mt-3">Revisión solicitada · el equipo la está revisando</p>}
        {estado === "entendido" && <p className="text-[11px] text-dim mt-3">Aviso leído</p>}
        {estado === "restaurada" && <p className="text-[11px] text-emerald-400 font-bold mt-3">¡Buenas noticias! Tras la revisión, tu publicación fue restaurada.</p>}
        {estado === "rechazada" && <p className="text-[11px] text-rose-400 font-bold mt-3">Revisión completada: la publicación no cumple las reglas y se mantiene eliminada.</p>}
        <p className="text-[10px] text-dim mt-2">Si crees que fue un error, usa "Enviar a verificación" y el equipo la revisará de nuevo.</p>
      </div>
    </div>
  );
}

function MessageBubble({ msg, chat, onOpenLightbox, onLongPress }: {
  msg: Message; chat: Chat;
  onOpenLightbox: (m: Message) => void;
  onLongPress: (m: Message) => void;
}) {
  const { s, authUid, contactById, actAs } = useStore();
  // Actuando como usuario de promoción, sus mensajes se ven como propios
  const mine = msg.from === authUid || msg.from === actAs?.uid || (msg.from === "me" && !authUid);
  const isPlatform = msg.from === PLATFORM_UID;
  const author = contactById(msg.from);
  // Press largo universal: móvil (480 ms, con vibración) o doble clic/clic derecho en PC
  const press = useLongPress(() => onLongPress(msg));

  if (msg.kind === "system") {
    return (
      <div className="flex justify-center py-1">
        <span className="text-[11px] text-dim bg-white/5 rounded-full px-3 py-1 max-w-[80%] text-center">{msg.text}</span>
      </div>
    );
  }

  const mediaTime = (
    <div className="flex items-center gap-1 justify-end mt-0.5">
      <span className="text-[10px] opacity-70">{new Date(msg.time).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</span>
      <EditedTag edited={msg.edited} />
      <StatusTicks msg={msg} mine={mine} />
    </div>
  );

  let body: React.ReactNode = null;
  switch (msg.kind) {
    case "text":
      body = (
        <>
          <RichTextWithPreview text={msg.text} compact />
          {mediaTime}
        </>
      );
      break;
    case "order": body = <OrderMessageCard snap={msg.order} text={msg.text} />; break;
    case "aviso": body = <AvisoMessageCard msg={msg} chatId={chat.id} />; break;
    case "image":
      body = (
        <>
          <button onClick={() => onOpenLightbox(msg)} className="block">
            <MImg src={msg.media} alt="Foto" className="rounded-xl max-h-64 object-cover" />
          </button>
          {mediaTime}
        </>
      );
      break;
    case "video":
      body = (
        <>
          <MVideo src={msg.media} controls className="rounded-xl max-h-64" onClick={(e) => e.stopPropagation()} />
          {mediaTime}
        </>
      );
      break;
    case "audio":
      body = (
        <div className="min-w-[200px]">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-full grad grid place-items-center text-white shrink-0"><Icon name="play" size={16} fill /></span>
            <div className="flex-1 flex items-end gap-[3px] h-7 overflow-hidden">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i} className="w-[3px] rounded-full opacity-70" style={{ background: mine ? "#fff" : "var(--accent)", height: `${5 + Math.abs(Math.sin(i * 1.7)) * 20}px` }} />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <MAudio src={msg.media} controls className="h-8 w-full max-w-[210px]" />
          </div>
          {mediaTime}
        </div>
      );
      break;
    case "file":
      body = (
        <>
          <MFileLink href={msg.media} downloadName={msg.file?.name}>
            <div className="flex items-center gap-3 min-w-[200px]">
              <span className="w-10 h-10 rounded-xl bg-white/10 grid place-items-center shrink-0"><Icon name="file" size={20} /></span>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate max-w-[180px]">{msg.file?.name}</p>
                <p className="text-[11px] opacity-70">{msg.file?.size} · toca para descargar</p>
              </div>
            </div>
          </MFileLink>
          {mediaTime}
        </>
      );
      break;
    case "sticker":
      body = (
        <>
          {msg.media
            ? <MImg src={msg.media} alt="Sticker" className="w-28 h-28 object-contain" />
            : <span className="text-[64px] leading-none block px-1 select-none">{msg.text}</span>}
          {mediaTime}
        </>
      );
      break;
    case "contact": {
      const c = contactById(msg.contactRef ?? "");
      body = (
        <>
          <div className="flex items-center gap-3 min-w-[190px]">
            <Avatar name={c?.name ?? "?"} grad={c?.grad ?? ["#8b5cf6", "#ec4899"]} photo={c?.photo} size={40} />
            <div>
              <p className="text-sm font-semibold">{c?.name}</p>
              <p className="text-[11px] opacity-70">{c?.handle}</p>
            </div>
          </div>
          {mediaTime}
        </>
      );
      break;
    }
    case "location": {
      const live = msg.loc?.live;
      const remaining = live ? Math.max(0, live.minutes - Math.floor((Date.now() - live.startedAt) / 60000)) : 0;
      body = (
        <div className="w-[230px]">
          <MapPreview lat={msg.loc?.lat ?? 19.43} lng={msg.loc?.lng ?? -99.13} live={!!live && remaining > 0} />
          <div className="flex items-center justify-between mt-1.5">
            <p className="text-[11px] opacity-75 truncate">{msg.loc?.label}</p>
            {live && remaining > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white shrink-0 ml-2" style={{ background: "rgba(0,0,0,0.35)" }}>
                {remaining} min restantes
              </span>
            )}
          </div>
          {mediaTime}
        </div>
      );
      break;
    }
    case "link":
      body = (
        <>
          <a href={msg.link?.url} target="_blank" rel="noreferrer" className="block w-[230px] rounded-xl overflow-hidden border border-white/20" onClick={(e) => e.stopPropagation()}>
            {msg.link?.image && (
              <img src={msg.link.image} alt={msg.link?.title} className="w-full h-28 object-cover" loading="lazy"
                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
            )}
            <div className="h-1.5" style={{ background: gradCss(["#8b5cf6", "#22d3ee"]) }} />
            <div className="p-3 bg-black/20">
              <p className="text-[10px] opacity-70 truncate">{msg.link?.url}</p>
              <p className="text-sm font-semibold mt-0.5">{msg.link?.title}</p>
              <p className="text-[11px] opacity-70 mt-0.5 line-clamp-2">{msg.link?.desc}</p>
            </div>
          </a>
          {mediaTime}
        </>
      );
      break;
    case "product":
      body = null;
      break;
    default: body = null;
  }

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className="relative max-w-[80%]"
        {...press}
      >
        {msg.reaction && (
          <div className={`absolute -bottom-3 ${mine ? "right-2" : "left-2"} z-10 bg-surface border border-line rounded-full px-1.5 text-sm leading-5`}>
            {msg.reaction}
          </div>
        )}
        <div
          className={`px-3 py-2 ${chatStyleClass(s.prefs.chatStyle)} ${mine ? "rounded-br-md" : "bg-surface2 rounded-bl-md"} ${msg.kind === "image" || msg.kind === "video" ? "p-1.5" : ""}`}
          style={mine ? { background: "var(--bubble-me)", color: "var(--bubble-text)", fontWeight: "var(--bubble-bold)" as any } : undefined}
        >
          {chat.type === "group" && !mine && (
            <p className="text-[11px] font-bold mb-0.5" style={{ color: mine ? "#fff" : "var(--accent)" }}>
              {isPlatform ? "Hey U! Oficial" : author?.name?.split(" ")[0] ?? "Miembro"}
            </p>
          )}
          {body}
        </div>
      </div>
    </div>
  );
}

// ============ Hoja de adjuntos ============
function AttachmentSheet({ open, onClose, chatId, onOpenLocation }: {
  open: boolean; onClose: () => void; chatId: ID; onOpenLocation: () => void;
}) {
  const { sendMessage, openCamera, authUid, toast } = useStore();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<HTMLInputElement | null>(null);
  const [pct, setPct] = useState<number | null>(null);

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>, kind: "media" | "file") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !authUid) return;
    setPct(0);
    onClose();
    try {
      // Subida real a Firestore (fotos hasta 12 MB, videos hasta 50 MB, archivos 25 MB)
      const res = await uploadMediaFile(authUid, file, setPct);
      if (res.kind === "video") await sendMessage(chatId, { kind: "video", media: res.url });
      else if (res.kind === "image") await sendMessage(chatId, { kind: "image", media: res.url });
      else await sendMessage(chatId, { kind: "file", file: { name: file.name, size: fileSizeStr(file.size), mime: file.type }, media: res.url });
    } catch (err: any) {
      toast(err?.message ?? "No se pudo subir el archivo");
    }
    setPct(null);
  };

  const options = [
    { icon: "image", label: "Galería", color: "#8b5cf6", fn: () => mediaRef.current?.click() },
    { icon: "camera", label: "Cámara", color: "#ec4899", fn: () => { onClose(); openCamera({ mode: "photo", allowSwitch: true, onCapture: (r) => { if (r.kind === "video") void sendVideoBlob(r.src); else sendMessage(chatId, { kind: "image", media: r.src }); } }); } },
    { icon: "file", label: "Archivo", color: "#22d3ee", fn: () => fileRef.current?.click() },
    { icon: "pin", label: "Ubicación", color: "#22c55e", fn: () => { onClose(); onOpenLocation(); } },
    { icon: "link", label: "Invitación", color: "#6366f1", fn: () => {
      onClose();
      sendMessage(chatId, { kind: "text", text: inviteText() });
    } },
  ];

  // Video grabado con la cámara: sube el blob a Storage
  const sendVideoBlob = async (blobOrUrl: string) => {
    try {
      let url = blobOrUrl;
      if (blobOrUrl.startsWith("blob:") || blobOrUrl.startsWith("data:")) {
        const blob = await (await fetch(blobOrUrl)).blob();
        const { uploadRecordedBlob } = await import("./storage");
        url = await uploadRecordedBlob(authUid ?? "anon", blob, "video");
      }
      await sendMessage(chatId, { kind: "video", media: url });
    } catch { toast("No se pudo subir el video"); }
  };

  return (
    <>
      <input ref={fileRef} type="file" className="hidden" onChange={(e) => void onFiles(e, "file")} />
      <input ref={mediaRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => void onFiles(e, "media")} />
      <Sheet open={open} onClose={onClose} title="Adjuntar">
        {pct !== null && (
          <div className="flex items-center gap-2.5 mb-3">
            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full grad rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] text-dim">{pct}%</span>
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          {options.map((o) => (
            <button key={o.label} onClick={o.fn} className="flex flex-col items-center gap-2 p-3 rounded-2xl hover:bg-white/5 active:scale-95 transition">
              <span className="w-14 h-14 rounded-full grid place-items-center text-white" style={{ background: o.color }}>
                <Icon name={o.icon} size={24} />
              </span>
              <span className="text-xs font-medium">{o.label}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-dim mt-3 text-center">Fotos hasta 12 MB · Videos hasta 50 MB · Archivos hasta 25 MB</p>
      </Sheet>
    </>
  );
}

// ============ Hoja de ubicación ============
function LocationSheet({ open, onClose, chatId }: { open: boolean; onClose: () => void; chatId: ID }) {
  const { sendMessage, toast } = useStore();
  const [opt, setOpt] = useState<"now" | 30 | 60 | 480>("now");
  const [coords, setCoords] = useState<{ lat: number; lng: number; real: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBusy(true);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => { setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude, real: true }); setBusy(false); },
        () => { setCoords({ lat: 19.4326, lng: -99.1332, real: false }); setBusy(false); },
        { timeout: 4000 },
      );
    } else { setCoords({ lat: 19.4326, lng: -99.1332, real: false }); setBusy(false); }
  }, [open]);

  const share = () => {
    if (!coords) return;
    const live = opt !== "now" ? { minutes: opt as number, startedAt: Date.now() } : undefined;
    sendMessage(chatId, {
      kind: "location",
      loc: { label: live ? `Ubicación en vivo (${opt} min)` : "Ubicación actual", lat: coords.lat, lng: coords.lng, live },
    });
    toast(live ? "Ubicación en vivo compartida" : "Ubicación compartida");
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Compartir ubicación">
      <div className="rounded-2xl overflow-hidden border border-line">
        <MapPreview lat={coords?.lat ?? 19.43} lng={coords?.lng ?? -99.13} />
      </div>
      <p className="text-xs text-dim mt-2 mb-4">
        {busy ? "Obteniendo tu posición..." : coords?.real
          ? `Tu ubicación: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
          : "Ubicación aproximada (permiso de ubicación no concedido)"}
      </p>
      <div className="space-y-2">
        {([
          { v: "now", icon: "pin", title: "Ubicación actual", desc: "Se comparte una sola vez" },
          { v: 30, icon: "radio", title: "En vivo por 30 minutos", desc: "Tu ubicación se actualiza en tiempo real" },
          { v: 60, icon: "radio", title: "En vivo por 1 hora", desc: "Tus contactos ven tu recorrido" },
          { v: 480, icon: "radio", title: "En vivo por 8 horas", desc: "Ideal para viajes y salidas largas" },
        ] as const).map((o) => (
          <button key={String(o.v)} onClick={() => setOpt(o.v as any)}
            className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition text-left ${String(opt) === String(o.v) ? "border-white/40 bg-white/5" : "border-line bg-surface2 hover:bg-white/5"}`}>
            <span className="w-10 h-10 rounded-full grid place-items-center shrink-0 text-white" style={{ background: "var(--accent)" }}>
              <Icon name={o.icon} size={18} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">{o.title}</span>
              <span className="block text-xs text-dim">{o.desc}</span>
            </span>
            {String(opt) === String(o.v) && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <button onClick={share} disabled={busy} className="grad w-full text-white font-semibold rounded-2xl py-3.5 mt-4 disabled:opacity-40">
        Compartir ubicación
      </button>
    </Sheet>
  );
}
