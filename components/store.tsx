// Store global de Hey U!: estado local (preferencias) + sincronización en
// tiempo real con la nube (chats, feed, historias, canales y contactos reales).
// Incluye la cola autorreparadora de envíos y las acciones universales
// de editar/borrar cualquier dato enviado o subido.
"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  ActiveCall, CallRecord, CaptureResult, Chat, Comment, Contact, EventItem, ID, Message,
  ParentalControls, Post, Prefs, State, Tab,
} from "./types";
import { SEED_VERSION, seedState, uid, GRADS } from "./data";
import { fbConfigured } from "./firebase-config";
import { THEMES, applyPrefs, playTone } from "./theme";
import * as cloud from "./cloud";
import { deleteMedia } from "./storage";

const LS_KEY = "heyu_state_v6";

// Convierte un data URI en Blob (para subirlo a Firebase Storage)
function dataUriToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(",");
  const mime = head.match(/:(.*?);/)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

interface Toast { id: string; msg: string }

// Usuario de promoción en el que el administrador está "actuando":
// todo lo que publique (Blynk, Wyless, Zyless, Novedades, ShaamView)
// queda en la nube como contenido de ESE usuario, sin etiqueta de prueba.
export interface ActAs { uid: ID; name: string; grad: [string, string] }
const ACTAS_KEY = "heyu_actas_v1";

function loadActAs(): ActAs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACTAS_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as ActAs;
    return v && v.uid && v.name && Array.isArray(v.grad) && v.grad.length === 2 ? v : null;
  } catch { return null; }
}

interface CameraRequest {
  mode: "photo" | "video";
  allowSwitch?: boolean;
  maxDurationSec?: number;
  onCapture: (r: CaptureResult) => void;
}

interface StoreCtx {
  s: State;
  now: number;
  tab: Tab;
  setTab: (t: Tab) => void;
  openChatId: ID | null;
  openChat: (id: ID | null) => void;
  openChannelId: ID | null;
  openChannel: (id: ID | null) => void;
  call: ActiveCall | null;
  setCall: React.Dispatch<React.SetStateAction<ActiveCall | null>>;
  storyView: { userId: ID; index: number } | null;
  setStoryView: (v: { userId: ID; index: number } | null) => void;
  typingChatId: ID | null;
  camera: CameraRequest | null;
  openCamera: (req: CameraRequest) => void;
  closeCamera: () => void;
  profileOpen: boolean;
  setProfileOpen: (b: boolean) => void;
  settingsOpen: boolean;
  setSettingsOpen: (b: boolean) => void;
  toasts: Toast[];
  toast: (msg: string) => void;
  deferredInstall: any;
  askInstall: () => void;
  authUid: string | null;
  // Modo "actuar como usuario de promoción" (solo administrador)
  actAs: ActAs | null;
  setActAs: (a: ActAs | null) => void;
  // cuenta
  register: (data: { name: string; permissions?: Partial<State["permissions"]>; email?: string; phone?: string; marketingOptIn?: boolean }) => Promise<void>;
  loginExisting: (uidA: string, email?: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateMe: (patch: Partial<State["me"]>) => void;
  setAccent: (c: string) => void;
  setPref: (patch: Partial<Prefs>) => void;
  setPermission: (k: keyof State["permissions"], v: boolean) => void;
  acceptTerms: () => void;
  setTourDone: () => void;
  // contactos
  blockContact: (id: ID) => void;
  unblockContact: (id: ID) => void;
  addImportedContacts: (list: { name: string; phone: string }[]) => number;
  checkContactsOnHeyU: (list: { name: string; phone: string }[]) => Promise<number>;
  addEvent: (ev: { title: string; date: string; time: string; place: string; invited: ID[] }) => ID;
  deleteEvent: (id: ID) => void;
  toggleGoing: (id: ID) => void;
  // chats
  starMsg: (chatId: ID, msg: Message) => void;
  unstarMsg: (msgId: ID) => void;
  setParental: (patch: Partial<ParentalControls>) => void;
  contactById: (id: ID) => Contact | undefined;
  chatTitle: (chat: Chat) => string;
  chatOfContact: (contactId: ID) => Chat;
  sendMessage: (chatId: ID, msg: Partial<Message>) => Promise<void>;
  markRead: (chatId: ID) => void;
  reactMsg: (chatId: ID, msgId: ID, emoji: string) => void;
  deleteMsg: (chatId: ID, msgId: ID) => void;
  editMsg: (chatId: ID, msgId: ID, text: string) => Promise<void>;
  createGroup: (name: string, memberIds: ID[]) => Promise<ID>;
  // feed
  publishPost: (text: string, media?: string, mediaKind?: "image" | "video") => Promise<void>;
  likePost: (id: ID) => void;
  addComment: (postId: ID, text: string) => Promise<void>;
  loadComments: (postId: ID) => void;
  deletePost: (id: ID) => Promise<void>;
  editPost: (id: ID, text: string) => Promise<void>;
  deleteComment: (postId: ID, commentId: ID) => Promise<void>;
  editComment: (postId: ID, commentId: ID, text: string) => Promise<void>;
  // historias
  addStoryItem: (item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }) => Promise<void>;
  markStorySeen: (userId: ID, itemId: ID) => void;
  deleteStoryItem: (itemId: ID) => Promise<void>;
  editStoryText: (itemId: ID, text: string, bg?: string) => Promise<void>;
  // canales
  createChannel: (name: string, description: string) => Promise<ID>;
  toggleJoinChannel: (id: ID) => void;
  postToChannel: (channelId: ID, data: { text: string; kind?: "text" | "image" | "video" | "file" | "link" | "product"; media?: string; file?: { name: string; size: string; mime: string }; link?: { url: string; title: string; desc?: string; image?: string }; productId?: string }) => Promise<void>;
  deleteChannelPost: (channelId: ID, msgId: ID, media?: string) => Promise<void>;
  editChannelPost: (channelId: ID, msgId: ID, text: string) => Promise<void>;
  deleteChannel: (id: ID) => Promise<void>;
  // ventas
  setMarketingOptIn: (v: boolean) => void;
  resetApp: () => void;
}

const Ctx = createContext<StoreCtx | null>(null);

function loadState(): State {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as State;
        if (parsed && parsed.version === SEED_VERSION) return parsed;
      }
    } catch { /* usa semilla */ }
  }
  return seedState();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State | null>(null);
  const patchS = useCallback((fn: (prev: State) => State) => setS((p) => (p ? fn(p) : p)), []);
  const [now, setNow] = useState<number>(0);
  const [tab, setTab] = useState<Tab>("chats");
  const [openChatId, setOpenChatId] = useState<ID | null>(null);
  const [openChannelId, setOpenChannelId] = useState<ID | null>(null);
  const [call, setCall] = useState<ActiveCall | null>(null);
  const [storyView, setStoryView] = useState<{ userId: ID; index: number } | null>(null);
  const typingChatId: ID | null = null;
  const [camera, setCamera] = useState<CameraRequest | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [deferredInstall, setDeferredInstall] = useState<any>(null);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [actAs, setActAsState] = useState<ActAs | null>(() => loadActAs());
  const setActAs = useCallback((a: ActAs | null) => {
    setActAsState(a);
    try { if (a) localStorage.setItem(ACTAS_KEY, JSON.stringify(a)); else localStorage.removeItem(ACTAS_KEY); } catch { /* */ }
  }, []);
  const prevLastAt = useRef<Map<string, number>>(new Map());
  // Cola autorreparadora: mensajes que no pudieron salir por falta de red
  const pendingSends = useRef<{ chatId: ID; chat: Chat; msg: Partial<Message>; ttl: string; tries: number }[]>([]);

  useEffect(() => {
    setS(loadState());
    setNow(Date.now());
  }, []);

  // Observador de autenticación real. Sincroniza TAMBIÉN el correo desde
  // Firebase: así el panel de administrador aparece siempre que la sesión
  // sea del dueño, aunque el estado guardado en el aparato sea viejo.
  useEffect(() => {
    return cloud.onAuth((u) => {
      setAuthUid(u ? u.uid : null);
      const em = (u?.email || "").trim().toLowerCase();
      if (em) patchS((prev) => (prev && (prev.email || "").trim().toLowerCase() !== em ? { ...prev, email: em } : prev));
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Aplicar tema, acento y preferencias visuales
  useEffect(() => {
    if (!s) return;
    applyPrefs(s.prefs);
    if (s.accent) {
      const r = document.documentElement.style;
      r.setProperty("--accent", s.accent);
      r.setProperty("--accent2", `color-mix(in srgb, ${s.accent} 60%, #ec4899)`);
    }
  }, [s?.prefs.theme, s?.prefs.bubble, s?.prefs.textColor, s?.prefs.appIcon, s?.accent]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reloj para tiempos relativos
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(iv);
  }, []);

  // Persistencia local
  useEffect(() => {
    if (!s) return;
    try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* almacenamiento lleno */ }
  }, [s]);

  // Evento de instalación PWA
  useEffect(() => {
    const onPrompt = (e: any) => { e.preventDefault(); setDeferredInstall(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const toast = useCallback((msg: string) => {
    const id = uid("t");
    setToasts((ts) => [...ts, { id, msg }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 2600);
  }, []);

  const askInstall = useCallback(async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      try {
        const res = await deferredInstall.userChoice;
        if (res?.outcome === "accepted") toast("Instalando Hey U! en tu dispositivo");
      } catch { /* el usuario canceló */ }
      setDeferredInstall(null);
    } else {
      toast("Abre el menú del navegador y elige Agregar a la pantalla de inicio");
    }
  }, [deferredInstall, toast]);

  // ============ Sincronización con la nube ============
  const active = !!s?.onboarded && !!authUid && fbConfigured;

  useEffect(() => {
    if (!active || !authUid) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(cloud.subscribeContacts(authUid, (list) => {
      patchS((prev) => {
        // contactos reales de la nube + importados locales (solo teléfono)
        const localOnly = prev.contacts.filter((c) => c.id.startsWith("imp-") && !list.some((k) => cloud.normPhone(k.phone ?? "") === cloud.normPhone(c.phone ?? "")));
        return { ...prev, contacts: [...list, ...localOnly] };
      });
    }));

    unsubs.push(cloud.subscribeChats(authUid, (list) => {
      // Actuando como usuario de promoción: oculta a ese personaje de la
      // lista de miembros para que el título del chat sea el interlocutor.
      const list2 = actAs ? list.map((c) => ({ ...c, members: c.members.filter((m) => m !== actAs.uid) })) : list;
      patchS((prev) => {
        // tono de mensaje nuevo
        for (const c of list2) {
          const prevAt = prevLastAt.current.get(c.id) ?? 0;
          if (c.lastTime && prevAt && c.lastTime > prevAt && c.lastFrom && c.lastFrom !== authUid) {
            if (prev.prefs.sounds && c.id !== openChatId) playTone(prev.prefs.toneMessages);
          }
          if (c.lastTime) prevLastAt.current.set(c.id, c.lastTime);
        }
        // conserva los mensajes ya cargados del chat abierto
        const merged = list2.map((c) => {
          const old = prev.chats.find((x) => x.id === c.id);
          return old && old.messages.length > 0 ? { ...c, messages: old.messages } : c;
        });
        return { ...prev, chats: merged };
      });
    }));

    unsubs.push(cloud.subscribePosts(authUid, (list) => patchS((prev) => ({ ...prev, posts: list }))));
    unsubs.push(cloud.subscribeStories((list) => patchS((prev) => ({ ...prev, stories: list }))));
    unsubs.push(cloud.subscribeChannels(authUid, (list) => patchS((prev) => ({ ...prev, channels: list }))));

    const hb = window.setInterval(() => cloud.heartbeat(authUid), 60_000);
    cloud.heartbeat(authUid);

    return () => { unsubs.forEach((u) => u()); window.clearInterval(hb); };
  }, [active, authUid, actAs?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mensajes del chat abierto (suscripción en vivo)
  useEffect(() => {
    if (!active || !openChatId || !authUid) return;
    cloud.cleanupExpired(openChatId);
    const unsub = cloud.subscribeMessages(openChatId, (msgs) => {
      patchS((prev) => ({
        ...prev,
        chats: prev.chats.map((c) => (c.id === openChatId ? { ...c, messages: msgs, unread: 0 } : c)),
      }));
    });
    return () => unsub();
  }, [active, openChatId, authUid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ============ Resolver medios: sube a Storage lo capturado localmente ============
  // data:/blob: → URL real de Firebase Storage; si no hay Storage configurado,
  // las fotos pequeñas quedan como data URI comprimida (fallback).
  const resolveMedia = useCallback(async (src?: string, kind?: string): Promise<string | undefined> => {
    if (!src) return undefined;
    const isLocal = src.startsWith("blob:") || src.startsWith("data:");
    if (!isLocal) return src;
    try {
      const { uploadBlob } = await import("./storage");
      // Actuando como usuario de promoción el archivo queda a su nombre
      const up = async (blob: Blob, folder: "images" | "videos" | "files") => (await uploadBlob(actAs?.uid ?? authUid ?? "anon", blob, folder, undefined, !!actAs)).url;
      if (src.startsWith("blob:")) {
        const blob = await (await fetch(src)).blob();
        return await up(blob, kind === "video" ? "videos" : "images");
      }
      if (src.startsWith("data:video")) return await up(dataUriToBlob(src), "videos");
      if (src.startsWith("data:audio")) return await up(dataUriToBlob(src), "files");
      // Imagen en data URI: sube comprimida
      if (src.length > 120_000) {
        const compressed = await cloud.compressImage(src);
        return await up(dataUriToBlob(compressed), "images");
      }
      return src; // imagen pequeña: se guarda inline
    } catch {
      // Sin Storage: fallback compresión para imágenes
      return kind === "image" ? await cloud.compressImage(src) : undefined;
    }
  }, [authUid, actAs?.uid]);

  const contactById = useCallback((id: ID) => s?.contacts.find((c) => c.id === id), [s?.contacts]);

  const chatTitle = useCallback((chat: Chat) => {
    if (chat.type === "group") return chat.name ?? "Grupo";
    const other = chat.members[0];
    if (other === "me") return s?.me.name ?? "Tú";
    if (other === cloud.PLATFORM_UID) return "Hey U! Oficial";
    const c = s?.contacts.find((x) => x.id === other);
    return c?.name ?? "Chat";
  }, [s?.contacts, s?.me.name]);

  const chatOfContact = useCallback((contactId: ID): Chat => {
    // Actuando como usuario de promoción, el chat se abre con SU identidad
    const me = actAs?.uid ?? authUid ?? "me";
    const existing = s?.chats.find((c) => c.type === "dm" && c.members[0] === contactId);
    if (existing) return existing;
    const chat: Chat = { id: cloud.dmIdFor(me, contactId), type: "dm", members: [contactId], messages: [], unread: 0 };
    // espacio local para poder abrir la conversación; la nube crea el documento al enviar
    patchS((prev) => (prev.chats.some((c) => c.id === chat.id) ? prev : { ...prev, chats: [chat, ...prev.chats] }));
    return chat;
  }, [authUid, actAs?.uid, s?.chats, patchS]);

  const sendMessage = useCallback(async (chatId: ID, msg: Partial<Message>) => {
    if (!s || !authUid) return;
    // Identidad del envío: el personaje de promoción si el dueño está actuando
    const fromUid = actAs?.uid ?? authUid;
    let chat = s.chats.find((c) => c.id === chatId);
    if (!chat) {
      // dm nuevo con un contacto
      const contact = s.contacts.find((c) => chatId.includes(c.id));
      if (!contact) { toast("No se encontró el chat"); return; }
      chat = { id: cloud.dmIdFor(fromUid, contact.id), type: "dm", members: [contact.id], messages: [], unread: 0 };
    }
    // optimista
    const optimistic: Message = { id: uid("m"), from: actAs ? actAs.uid : "me", kind: msg.kind ?? "text", text: msg.text, media: msg.media, time: Date.now(), status: "sent" } as Message;
    patchS((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => (c.id === chatId
        ? { ...c, messages: [...c.messages, optimistic], lastTime: optimistic.time, lastText: optimistic.text ?? (msg.kind === "sticker" ? "Sticker" : optimistic.kind === "audio" ? "Nota de voz" : ""), lastFrom: "me" }
        : c)),
    }));
    try {
      const media = await resolveMedia(msg.media, msg.kind);
      await cloud.sendMessageCloud({ ...chat, members: chat.members }, fromUid, { ...msg, media }, s.prefs.temporaryMsgs, !!actAs);
    } catch {
      // AGENTE AUTORREPARADOR: en vez de perder el mensaje, queda en cola
      // y se reenvía solo cuando vuelva la conexión (o cada 45 s).
      pendingSends.current.push({ chatId, chat: { ...chat, members: chat.members }, msg, ttl: s.prefs.temporaryMsgs, tries: 0 });
      toast("Sin conexión: se enviará automáticamente al reconectar");
    }
  }, [authUid, actAs, s, patchS, toast, resolveMedia]);

  // Reintento automático de la cola de envíos (red, latido o pestaña visible)
  const flushPendingSends = useCallback(async () => {
    if (!authUid || pendingSends.current.length === 0) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const queue = [...pendingSends.current];
    pendingSends.current = [];
    for (const item of queue) {
      if (item.tries >= 6) continue; // abandonado tras 6 intentos
      try {
        const media = await resolveMedia(item.msg.media, item.msg.kind);
        await cloud.sendMessageCloud(item.chat, authUid, { ...item.msg, media }, item.ttl);
      } catch {
        pendingSends.current.push({ ...item, tries: item.tries + 1 });
      }
    }
  }, [authUid, resolveMedia]);

  useEffect(() => {
    const resync = () => { void flushPendingSends(); };
    window.addEventListener("heyu-resync", resync);
    return () => window.removeEventListener("heyu-resync", resync);
  }, [flushPendingSends]);

  const markRead = useCallback((chatId: ID) => {
    patchS((prev) => ({ ...prev, chats: prev.chats.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)) }));
    if (authUid) cloud.markReadCloud(chatId, authUid);
  }, [authUid, patchS]);

  const reactMsg = useCallback((chatId: ID, msgId: ID, emoji: string) => {
    patchS((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => {
        if (c.id !== chatId) return c;
        return {
          ...c,
          messages: c.messages.map((m) => {
            if (m.id !== msgId) return m;
            return { ...m, reaction: m.reaction === emoji ? undefined : emoji };
          }),
        };
      }),
    }));
    if (authUid) cloud.reactMsgCloud(chatId, msgId, emoji);
  }, [authUid, patchS]);

  const deleteMsg = useCallback((chatId: ID, msgId: ID) => {
    // Borra también el medio adjunto (foto/video/nota/archivo) para liberar espacio
    const chat = s?.chats.find((c) => c.id === chatId);
    const msg = chat?.messages.find((m) => m.id === msgId);
    if (msg?.media) void deleteMedia(msg.media);
    patchS((prev) => ({ ...prev, chats: prev.chats.map((c) => (c.id === chatId ? { ...c, messages: c.messages.filter((m) => m.id !== msgId) } : c)) }));
    if (authUid) {
      cloud.deleteMsgCloud(chatId, msgId);
      // Si se borró el ÚLTIMO mensaje, refresca la vista previa de la lista
      // de chats para que no quede el texto de un mensaje ya eliminado.
      const wasLast = !!chat?.messages.length && chat.messages[chat.messages.length - 1].id === msgId;
      if (wasLast) {
        const remaining = (chat?.messages ?? []).filter((m) => m.id !== msgId);
        const last = remaining[remaining.length - 1];
        const label = last
          ? (last.text
            ?? (last.kind === "image" ? "Foto" : last.kind === "video" ? "Video" : last.kind === "audio" ? "Nota de voz"
              : last.kind === "file" ? `Archivo: ${last.file?.name ?? ""}` : "Mensaje"))
          : "Mensaje eliminado";
        void cloud.setChatPreviewCloud(chatId, last?.from ?? authUid, label);
      }
    }
  }, [authUid, patchS, s?.chats]);

  const editMsg = useCallback(async (chatId: ID, msgId: ID, text: string) => {
    patchS((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => (c.id === chatId
        ? { ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, text, edited: true } : m)) }
        : c)),
    }));
    if (authUid) await cloud.editMsgCloud(chatId, msgId, text);
    toast("Mensaje editado");
  }, [authUid, patchS, toast]);

  const createGroup = useCallback(async (name: string, memberIds: ID[]) => {
    if (!authUid) return "";
    // Actuando como usuario de promoción: el grupo lo "crea" el personaje,
    // pero el dueño queda como miembro para poder seguirlo viendo.
    const members = actAs ? [...new Set([...memberIds, authUid])] : memberIds;
    const id = await cloud.createGroupCloud(name, members, actAs?.uid ?? authUid);
    toast(`Grupo ${name} creado`);
    return id;
  }, [authUid, actAs, toast]);

  // ============ Feed ============
  const publishPost = useCallback(async (text: string, media?: string, mediaKind?: "image" | "video") => {
    if (!authUid || !s) return;
    const m = await resolveMedia(media, mediaKind);
    await cloud.publishPostCloud(actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Usuario"), (actAs?.grad ?? s.me.grad) as [string, string], text, m, mediaKind, !!actAs);
  }, [authUid, actAs, s, resolveMedia]);

  const likePost = useCallback((id: ID) => {
    patchS((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === id ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)),
    }));
    const post = s?.posts.find((p) => p.id === id);
    if (authUid && post) cloud.likePostCloud(id, actAs?.uid ?? authUid, !post.likedByMe);
  }, [authUid, actAs?.uid, s?.posts, patchS]);

  const loadComments = useCallback((postId: ID) => {
    const unsub = cloud.subscribeComments(postId, (comments: Comment[]) => {
      patchS((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === postId ? { ...p, comments, commentsCount: comments.length } : p)) }));
      setTimeout(() => unsub(), 80);
    });
  }, [patchS]);

  const addComment = useCallback(async (postId: ID, text: string) => {
    if (!authUid || !s) return;
    await cloud.addCommentCloud(postId, actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Usuario"), (actAs?.grad ?? s.me.grad) as [string, string], text, !!actAs);
    loadComments(postId);
  }, [authUid, actAs, s, loadComments]);

  const deletePost = useCallback(async (id: ID) => {
    const post = s?.posts.find((p) => p.id === id);
    patchS((prev) => ({ ...prev, posts: prev.posts.filter((p) => p.id !== id) }));
    if (authUid) await cloud.deletePostCloud(id, post?.media);
    toast("Publicación eliminada");
  }, [authUid, s?.posts, patchS, toast]);

  const editPost = useCallback(async (id: ID, text: string) => {
    patchS((prev) => ({ ...prev, posts: prev.posts.map((p) => (p.id === id ? { ...p, text, edited: true } : p)) }));
    if (authUid) await cloud.editPostCloud(id, text);
    toast("Publicación editada");
  }, [authUid, patchS, toast]);

  const deleteComment = useCallback(async (postId: ID, commentId: ID) => {
    patchS((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === postId
        ? { ...p, comments: p.comments.filter((c) => c.id !== commentId), commentsCount: Math.max(0, (p.commentsCount ?? p.comments.length) - 1) }
        : p)),
    }));
    if (authUid) await cloud.deleteCommentCloud(postId, commentId);
    toast("Comentario eliminado");
  }, [authUid, patchS, toast]);

  const editComment = useCallback(async (postId: ID, commentId: ID, text: string) => {
    patchS((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === postId
        ? { ...p, comments: p.comments.map((c) => (c.id === commentId ? { ...c, text, edited: true } : c)) }
        : p)),
    }));
    if (authUid) await cloud.editCommentCloud(postId, commentId, text);
    toast("Comentario editado");
  }, [authUid, patchS, toast]);

  // ============ Historias ============
  const addStoryItem = useCallback(async (item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }) => {
    if (!authUid || !s) return;
    const src = await resolveMedia(item.src, item.kind);
    await cloud.addStoryCloud(actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Usuario"), (actAs?.grad ?? s.me.grad) as [string, string], {
      kind: item.kind === "text" ? "text" : item.kind,
      src, text: item.text, bg: item.bg,
    }, !!actAs);
    toast("Estado publicado · desaparece en 24 h");
  }, [authUid, actAs, s, toast, resolveMedia]);

  const markStorySeen = useCallback((userId: ID, itemId: ID) => {
    patchS((prev) => (prev.seenStories.includes(itemId) ? prev : { ...prev, seenStories: [...prev.seenStories, itemId] }));
    if (authUid) cloud.markStorySeenCloud([itemId], authUid);
  }, [authUid, patchS]);

  const deleteStoryItem = useCallback(async (itemId: ID) => {
    const item = s?.stories.find((st) => st.items.some((i) => i.id === itemId))?.items.find((i) => i.id === itemId);
    patchS((prev) => ({
      ...prev,
      stories: prev.stories.map((st) => ({ ...st, items: st.items.filter((i) => i.id !== itemId) })).filter((st) => st.items.length > 0),
      seenStories: prev.seenStories.filter((x) => x !== itemId),
    }));
    if (authUid) await cloud.deleteStoryCloud(itemId, item?.src);
    toast("Estado eliminado");
  }, [authUid, s?.stories, patchS, toast]);

  const editStoryText = useCallback(async (itemId: ID, text: string, bg?: string) => {
    patchS((prev) => ({
      ...prev,
      stories: prev.stories.map((st) => ({
        ...st,
        items: st.items.map((i) => (i.id === itemId ? { ...i, text, bg: bg ?? i.bg, edited: true } : i)),
      })),
    }));
    if (authUid) await cloud.editStoryCloud(itemId, text, bg);
    toast("Estado editado");
  }, [authUid, patchS, toast]);

  // ============ Canales ============
  const createChannel = useCallback(async (name: string, description: string) => {
    if (!authUid || !s) return "";
    const grad = GRADS[Math.floor(Math.random() * GRADS.length)];
    const id = await cloud.createChannelCloud(actAs?.uid ?? authUid, name, description, grad, actAs?.name ?? (s.me.name || "Usuario"), !!actAs);
    toast("Canal creado");
    return id;
  }, [authUid, actAs, s, toast]);

  const toggleJoinChannel = useCallback((id: ID) => {
    const ch = s?.channels.find((c) => c.id === id);
    if (!authUid || !ch) return;
    patchS((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => (c.id === id ? { ...c, joined: !c.joined, members: c.members + (c.joined ? -1 : 1) } : c)),
    }));
    cloud.toggleJoinChannelCloud(id, authUid, !ch.joined);
  }, [authUid, s?.channels, patchS]);

  const postToChannel = useCallback(async (channelId: ID, data: { text: string; kind?: "text" | "image" | "video" | "file" | "link" | "product"; media?: string; file?: { name: string; size: string; mime: string }; link?: { url: string; title: string; desc?: string; image?: string }; productId?: string }) => {
    if (!authUid || !s) return;
    await cloud.postToChannelCloud(channelId, actAs?.uid ?? authUid, actAs?.name ?? (s.me.name || "Usuario"), (actAs?.grad ?? s.me.grad) as [string, string], data, !!actAs);
  }, [authUid, actAs, s]);

  const deleteChannelPost = useCallback(async (channelId: ID, msgId: ID, media?: string) => {
    // Borra también el archivo adjunto (foto/video/archivo) para que la
    // publicación desaparezca POR COMPLETO, hasta el último byte.
    if (media) void deleteMedia(media);
    if (authUid) await cloud.deleteChannelMsgCloud(channelId, msgId, media);
    toast("Publicación eliminada");
  }, [authUid, toast]);

  // Elimina el canal entero (solo el dueño): publicaciones, catálogo y canal.
  const deleteChannel = useCallback(async (id: ID) => {
    patchS((prev) => ({ ...prev, channels: prev.channels.filter((c) => c.id !== id) }));
    if (authUid) await cloud.deleteChannelCloud(id);
    toast("Canal eliminado con todo su contenido");
  }, [authUid, patchS, toast]);

  const editChannelPost = useCallback(async (channelId: ID, msgId: ID, text: string) => {
    if (authUid) await cloud.editChannelMsgCloud(channelId, msgId, text);
    toast("Publicación editada");
  }, [authUid, toast]);

  // ============ Consentimientos y datos de ventas ============
  const setMarketingOptIn = useCallback((v: boolean) => {
    patchS((prev) => ({ ...prev, marketingOptIn: v }));
    if (authUid) cloud.saveConsents(authUid, { marketing: v ? { version: "mkt-1.0", at: Date.now() } : null });
    toast(v ? "Recibirás ofertas y promociones" : "No recibirás ofertas ni promociones");
  }, [authUid, patchS, toast]);

  // Sincroniza ventas liquidadas del perfil (nivel y comisión)
  useEffect(() => {
    if (!active || !authUid) return;
    cloud.getSalesCount(authUid).then((n) => patchS((prev) => ({ ...prev, salesCount: n }))).catch(() => {});
  }, [active, authUid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ============ Cuenta ============
  const register = useCallback(async (data: { name: string; permissions?: Partial<State["permissions"]>; email?: string; phone?: string; marketingOptIn?: boolean }) => {
    const u = cloud.currentAuthUid();
    if (!u) { toast("No hay sesión activa"); return; }
    const handle = (data.name.trim().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "usuario") + Math.floor(Math.random() * 90 + 10);
    const inviteCode = await cloud.ensureUserDoc({
      uid: u,
      name: data.name.trim() || "Usuario",
      handle,
      grad: GRADS[Math.floor(Math.random() * GRADS.length)],
      email: data.email,
      phone: data.phone,
    });
    // ¿Nos invitó alguien? (enlace con ?inv=CODIGO)
    await cloud.processInviteCode(u);
    // Prueba de consentimientos (Términos, Privacidad, edad, permisos, marketing)
    const at = Date.now();
    await cloud.saveConsents(u, {
      terms: { version: "tc-2.0", at },
      privacy: { version: "priv-2.0", at },
      age: { version: "age-1.0", at },
      marketing: data.marketingOptIn ? { version: "mkt-1.0", at } : null,
      permissions: Object.fromEntries(Object.entries(data.permissions ?? {}).map(([k, v]) => [k, { version: "perm-1.0", at, granted: v }])),
    });
    patchS((prev) => ({
      ...prev,
      onboarded: true,
      verified: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
      ageConfirmed: true,
      marketingOptIn: !!data.marketingOptIn,
      registeredAt: at,
      email: data.email ?? prev.email,
      phone: data.phone ?? prev.phone,
      permissions: { ...prev.permissions, ...(data.permissions ?? {}) },
      me: { ...prev.me, name: data.name.trim() || "Usuario", handle, inviteCode },
    }));
    toast("Cuenta creada. Bienvenido a Hey U!");
  }, [patchS, toast]);

  const loginExisting = useCallback(async (u: string, email?: string) => {
    const profile = await cloud.getUser(u);
    await cloud.processInviteCode(u); // si llegó con enlace de invitación, conecta
    patchS((prev) => ({
      ...prev,
      onboarded: true,
      verified: true,
      email: email ?? profile?.email ?? "",
      phone: profile?.phone ?? "",
      registeredAt: prev.registeredAt || Date.now(),
      me: {
        ...prev.me,
        name: profile?.name ?? prev.me.name,
        handle: profile?.handle ?? prev.me.handle,
        photo: profile?.photo ?? prev.me.photo,
        bio: profile?.bio ?? prev.me.status,
        grad: profile?.grad ?? prev.me.grad,
        inviteCode: profile?.inviteCode,
      },
    }));
    toast("¡Bienvenido de vuelta!");
  }, [patchS, toast]);

  const logout = useCallback(async () => {
    await cloud.signOutCloud();
    setAuthUid(null);
    setActAs(null); // nunca quedarse actuando tras cerrar sesión
    const fresh = seedState();
    setS(fresh);
    setOpenChatId(null);
    setTab("chats");
    try { localStorage.setItem(LS_KEY, JSON.stringify(fresh)); } catch { /* */ }
    toast("Sesión cerrada");
  }, [toast, setActAs]);

  const deleteAccount = useCallback(async () => {
    await cloud.deleteMyAccount();
    await logout();
    toast("Cuenta eliminada");
  }, [logout, toast]);

  const updateMe = useCallback((patch: Partial<State["me"]>) => {
    patchS((prev) => ({ ...prev, me: { ...prev.me, ...patch } }));
    if (authUid && (patch.name || patch.status || patch.photo)) {
      cloud.updateUser(authUid, { name: patch.name, bio: patch.status, photo: patch.photo });
    }
  }, [authUid, patchS]);

  const setPref = useCallback((patch: Partial<Prefs>) => {
    patchS((prev) => {
      let accent = prev.accent;
      if (patch.theme) {
        const t = THEMES.find((x) => x.id === patch.theme);
        if (t) accent = t.vars.accent;
      }
      return { ...prev, accent, prefs: { ...prev.prefs, ...patch } };
    });
  }, []);

  const setPermission = useCallback((k: keyof State["permissions"], v: boolean) => {
    patchS((prev) => ({ ...prev, permissions: { ...prev.permissions, [k]: v } }));
    if (k === "notifications" && v) toast("Notificaciones activadas");
  }, [toast]);

  const acceptTerms = useCallback(() => {
    patchS((prev) => ({ ...prev, acceptedTerms: true, acceptedPrivacy: true }));
  }, []);

  const setTourDone = useCallback(() => {
    patchS((prev) => ({ ...prev, tourDone: true }));
  }, [patchS]);

  const blockContact = useCallback((id: ID) => {
    patchS((prev) => (prev.blocked.includes(id) ? prev : { ...prev, blocked: [...prev.blocked, id] }));
    toast("Contacto bloqueado");
  }, [toast]);

  const unblockContact = useCallback((id: ID) => {
    patchS((prev) => ({ ...prev, blocked: prev.blocked.filter((x) => x !== id) }));
    toast("Contacto desbloqueado");
  }, [toast]);

  // Contactos importados de la agenda (solo locales, hasta que se confirmen en la nube)
  const addImportedContacts = useCallback((list: { name: string; phone: string }[]) => {
    const norm = (p: string) => (p || "").replace(/\D/g, "");
    const existing = new Set((s?.contacts ?? []).map((c) => norm(c.phone ?? c.handle)));
    const fresh: Contact[] = [];
    for (const item of list) {
      const phone = (item.phone || "").trim();
      const key = norm(phone);
      if (key.length < 7 || existing.has(key)) continue;
      existing.add(key);
      fresh.push({
        id: "imp-" + key,
        name: (item.name || "").trim() || phone,
        handle: "@" + key.slice(-8),
        phone,
        grad: GRADS[fresh.length % GRADS.length],
        bio: "Invitado a Hey U!",
        onHeyU: false,
      });
    }
    if (fresh.length > 0) {
      patchS((prev) => ({ ...prev, contacts: [...fresh, ...prev.contacts] }));
    }
    return fresh.length;
  }, [s, patchS]);

  // Cruza la agenda con la nube: marca a los que YA tienen Hey U! y los conecta
  const checkContactsOnHeyU = useCallback(async (list: { name: string; phone: string }[]) => {
    if (!authUid) return 0;
    const found = await cloud.matchPhoneContacts(list);
    if (found.length > 0) {
      await Promise.all(found.map((f) => cloud.linkFriends(authUid, f.id)));
      // los amigos llegan por la suscripción; actualiza también los locales ya
      patchS((prev) => {
        const local = prev.contacts.filter((c) => !found.some((f) => cloud.normPhone(f.phone ?? "") === cloud.normPhone(c.phone ?? "")));
        return { ...prev, contacts: [...found, ...local] };
      });
    }
    return found.length;
  }, [authUid, patchS]);

  const addEvent = useCallback((ev: { title: string; date: string; time: string; place: string; invited: ID[] }) => {
    const id = uid("ev-");
    const full: EventItem = { id, ...ev, going: [], createdBy: "me" };
    patchS((prev) => ({ ...prev, events: [full, ...prev.events] }));
    toast("Evento creado");
    return id;
  }, [toast]);

  const deleteEvent = useCallback((id: ID) => {
    patchS((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
    toast("Evento eliminado");
  }, [toast]);

  const toggleGoing = useCallback((id: ID) => {
    patchS((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, going: e.going.includes("me") ? e.going.filter((x) => x !== "me") : [...e.going, "me"] } : e)),
    }));
  }, []);

  const starMsg = useCallback((chatId: ID, msg: Message) => {
    patchS((prev) => (prev.starred.some((x) => x.msgId === msg.id) ? prev : {
      ...prev,
      starred: [{ chatId, msgId: msg.id, text: msg.text ?? "Adjunto", time: msg.time }, ...prev.starred],
    }));
    toast("Mensaje guardado en Destacados");
  }, [toast]);

  const unstarMsg = useCallback((msgId: ID) => {
    patchS((prev) => ({ ...prev, starred: prev.starred.filter((x) => x.msgId !== msgId) }));
  }, []);

  const setParental = useCallback((patch: Partial<ParentalControls>) => {
    patchS((prev) => ({ ...prev, parental: { ...prev.parental, ...patch } }));
  }, []);

  const resetApp = useCallback(() => {
    try { localStorage.removeItem(LS_KEY); } catch { /* nada */ }
    setS(seedState());
    setOpenChatId(null);
    setTab("chats");
  }, []);

  const openCamera = useCallback((req: CameraRequest) => setCamera(req), []);
  const closeCamera = useCallback(() => setCamera(null), []);

  const value = useMemo<StoreCtx | null>(() => {
    if (!s) return null;
    return {
    s, now, tab, setTab,
    openChatId, openChat: setOpenChatId,
    openChannelId, openChannel: setOpenChannelId,
    call, setCall,
    storyView, setStoryView, typingChatId,
    camera, openCamera, closeCamera,
    profileOpen, setProfileOpen, settingsOpen, setSettingsOpen,
    toasts, toast,
    deferredInstall, askInstall,
    authUid,
    actAs, setActAs,
    register, loginExisting, logout, deleteAccount, updateMe, setAccent: (c: string) => patchS((prev) => ({ ...prev, accent: c })),
    setPref, setPermission, acceptTerms, setTourDone, setMarketingOptIn,
    blockContact, unblockContact, addImportedContacts, checkContactsOnHeyU, addEvent, deleteEvent, toggleGoing,
    starMsg, unstarMsg, setParental,
    contactById, chatTitle, chatOfContact,
    sendMessage, markRead, reactMsg, deleteMsg, editMsg, createGroup,
    publishPost, likePost, addComment, loadComments, deletePost, editPost, deleteComment, editComment,
    addStoryItem, markStorySeen, deleteStoryItem, editStoryText,
    createChannel, toggleJoinChannel, postToChannel, deleteChannelPost, editChannelPost, deleteChannel,
    resetApp,
    } as StoreCtx;
  }, [
    s, now, tab, openChatId, openChannelId, call, storyView, camera, profileOpen, settingsOpen,
    toasts, toast, deferredInstall, askInstall, authUid, actAs, setActAs,
    register, loginExisting, logout, deleteAccount, updateMe, setPref, setPermission, acceptTerms, setTourDone, setMarketingOptIn,
    blockContact, unblockContact, addImportedContacts, checkContactsOnHeyU, addEvent, deleteEvent, toggleGoing,
    starMsg, unstarMsg, setParental,
    contactById, chatTitle, chatOfContact, sendMessage, markRead, reactMsg, deleteMsg, editMsg, createGroup,
    publishPost, likePost, addComment, loadComments, deletePost, editPost, deleteComment, editComment,
    addStoryItem, markStorySeen, deleteStoryItem, editStoryText,
    createChannel, toggleJoinChannel, postToChannel, deleteChannelPost, editChannelPost, deleteChannel,
    openCamera, closeCamera,
  ]);

  if (!value) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-[#0b0b16]">
        <div className="flex flex-col items-center gap-4">
          <div className="floaty">
            <img src="/icons/logo-full.png" alt="Hey U!" width={96} height={96} style={{ width: 96, height: 96 }} draggable={false} />
          </div>
          <p className="text-2xl font-extrabold tracking-tight text-white">Hey U<span style={{ color: "#f97316" }}>!</span></p>
        </div>
      </div>
    );
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): StoreCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore debe usarse dentro de StoreProvider");
  return v;
}
