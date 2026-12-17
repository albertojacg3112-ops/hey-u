// Store global de Hey U!: estado, persistencia en localStorage y acciones
"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  ActiveCall, CallRecord, CaptureResult, Chat, Contact, EventItem, ID, Message, ParentalControls, Post, Prefs, State, Tab,
} from "./types";
import { GENERIC_REPLIES, REPLIES, SEED_VERSION, defaultStateExtras, seedState, uid } from "./data";
import { THEMES, applyPrefs, playTone } from "./theme";

const LS_KEY = "heyu_state_v5";

interface Toast { id: string; msg: string }

interface CameraRequest {
  mode: "photo" | "video";
  allowSwitch?: boolean;
  maxDurationSec?: number;   // límite de grabación (ej. 5s para estados)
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
  installPrompt: ((promptObj: { prompt: () => void }) => void) | null;
  setInstallPrompt: (fn: ((promptObj: { prompt: () => void }) => void) | null) => void;
  deferredInstall: any;
  askInstall: () => void;
  // acciones de datos
  register: (data: { phone: string; name: string; permissions?: Partial<State["permissions"]> }) => void;
  finishOnboarding: (name: string) => void;
  updateMe: (patch: Partial<State["me"]>) => void;
  setAccent: (c: string) => void;
  setPref: (patch: Partial<Prefs>) => void;
  setPermission: (k: keyof State["permissions"], v: boolean) => void;
  changeNumber: (phone: string) => void;
  acceptTerms: () => void;
  blockContact: (id: ID) => void;
  unblockContact: (id: ID) => void;
  addImportedContacts: (list: { name: string; phone: string }[]) => number;
  addEvent: (ev: { title: string; date: string; time: string; place: string; invited: ID[] }) => ID;
  deleteEvent: (id: ID) => void;
  toggleGoing: (id: ID) => void;
  removeDevice: (id: ID) => void;
  toggleConnectedApp: (id: ID) => void;
  regenApiKey: () => void;
  starMsg: (chatId: ID, msg: Message) => void;
  unstarMsg: (msgId: ID) => void;
  setParental: (patch: Partial<ParentalControls>) => void;
  contactById: (id: ID) => Contact | undefined;
  chatTitle: (chat: Chat) => string;
  chatOfContact: (contactId: ID) => Chat;
  sendMessage: (chatId: ID, msg: Partial<Message>) => void;
  markRead: (chatId: ID) => void;
  reactMsg: (chatId: ID, msgId: ID, emoji: string) => void;
  deleteMsg: (chatId: ID, msgId: ID) => void;
  createGroup: (name: string, memberIds: ID[]) => ID;
  createChannel: (name: string, kind: "sales" | "video", description: string) => ID;
  toggleJoinChannel: (id: ID) => void;
  buyProduct: (channelId: ID, productId: ID) => void;
  publishPost: (text: string, media?: string, mediaKind?: "image" | "video") => void;
  likePost: (id: ID) => void;
  addComment: (postId: ID, text: string) => void;
  addStoryItem: (item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }) => void;
  markStorySeen: (userId: ID, itemId: ID) => void;
  addCallRecord: (r: Omit<CallRecord, "id">) => void;
  matchProfile: (contactId: ID) => void;
  passProfile: (contactId: ID) => void;
  resetApp: () => void;
}

const Ctx = createContext<StoreCtx | null>(null);

function loadState(): State {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as State;
        if (parsed && parsed.version === SEED_VERSION) {
          // Asegura campos nuevos (ads) en estados guardados de la misma versión
          if (!parsed.ads) parsed.ads = seedState().ads;
          return parsed;
        }
      }
      // Migración desde la versión 4: conserva todo y agrega la publicidad
      const old4 = localStorage.getItem("heyu_state_v4");
      if (old4) {
        const prev = JSON.parse(old4) as any;
        if (prev && prev.version === 4) {
          const base = seedState();
          const migrated: State = { ...base, ...prev, ads: base.ads } as State;
          return migrated;
        }
      }
      // Migración desde la versión 3: conserva chats y datos, agrega registro y preferencias
      const old = localStorage.getItem("heyu_state_v3");
      if (old) {
        const prev = JSON.parse(old) as any;
        if (prev && prev.version === 3) {
          const base = seedState();
          const migrated: State = {
            ...base,
            ...prev,
            ...defaultStateExtras(),
            version: SEED_VERSION,
            phone: prev.phone ?? "+52 55 0000 0000",
            verified: true,
            acceptedTerms: true,
            acceptedPrivacy: true,
            ageConfirmed: true,
            registeredAt: prev.registeredAt ?? Date.now(),
            permissions: prev.permissions ?? { notifications: true, contacts: true, camera: true, microphone: true, photos: true, location: false },
            prefs: { ...(base.prefs), ...(prev.prefs ?? {}) },
          } as State;
          migrated.events = base.events;
          migrated.devices = base.devices;
          migrated.connectedApps = base.connectedApps;
          return migrated;
        }
      }
    } catch { /* usa semilla */ }
  }
  return seedState();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // El estado se carga solo en el navegador para evitar prerender con Date.now()
  const [s, setS] = useState<State | null>(null);
  const patchS = useCallback((fn: (prev: State) => State) => setS((p) => (p ? fn(p) : p)), []);
  const [now, setNow] = useState<number>(0);
  const [tab, setTab] = useState<Tab>("chats");
  const [openChatId, setOpenChatId] = useState<ID | null>(null);
  const [openChannelId, setOpenChannelId] = useState<ID | null>(null);
  const [call, setCall] = useState<ActiveCall | null>(null);
  const [storyView, setStoryView] = useState<{ userId: ID; index: number } | null>(null);
  const [typingChatId, setTypingChatId] = useState<ID | null>(null);
  const [camera, setCamera] = useState<CameraRequest | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [deferredInstall, setDeferredInstall] = useState<any>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    setS(loadState());
    setNow(Date.now());
  }, []);

  // Aplicar tema, acento y preferencias visuales
  useEffect(() => {
    if (!s) return;
    applyPrefs(s.prefs);
    // El acento personalizado (Tu Vibe) puede overridear el del tema
    if (s.accent) {
      const r = document.documentElement.style;
      r.setProperty("--accent", s.accent);
      r.setProperty("--accent2", `color-mix(in srgb, ${s.accent} 60%, #ec4899)`);
    }
  }, [s?.prefs.theme, s?.prefs.bubble, s?.prefs.textColor, s?.prefs.appIcon, s?.accent]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reloj para ubicaciones en vivo
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(iv);
  }, []);

  // Persistencia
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

  useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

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
      } catch { /* el usuario cancelo */ }
      setDeferredInstall(null);
    } else {
      toast("Abre el menu del navegador y elige Agregar a la pantalla de inicio");
    }
  }, [deferredInstall, toast]);

  // ================= Acciones =================
  const contactById = useCallback((id: ID) => s?.contacts.find((c) => c.id === id), [s?.contacts]);

  const chatTitle = useCallback((chat: Chat) => {
    if (chat.type === "group") return chat.name ?? "Grupo";
    const other = chat.members[0];
    const c = s?.contacts.find((x) => x.id === other);
    return c?.name ?? "Chat";
  }, [s?.contacts]);

  const patchChat = useCallback((chatId: ID, fn: (c: Chat) => Chat) => {
    patchS((prev) => ({ ...prev, chats: prev.chats.map((c) => (c.id === chatId ? fn(c) : c)) }));
  }, []);

  const chatOfContact = useCallback((contactId: ID) => {
    const existing = s?.chats.find((c) => c.type === "dm" && c.members[0] === contactId);
    if (existing) return existing;
    const chat: Chat = { id: uid("c-"), type: "dm", members: [contactId], messages: [], unread: 0 };
    // crea de forma diferida si no existe
    patchS((prev) => (prev.chats.some((c) => c.id === chat.id) ? prev : { ...prev, chats: [chat, ...prev.chats] }));
    return chat;
  }, [s?.chats]);

  const sendMessage = useCallback((chatId: ID, msg: Partial<Message>) => {
    const id = uid("m");
    const full: Message = { id, from: "me", kind: "text", time: Date.now(), status: "sent", ...msg } as Message;
    patchS((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, full] } : c)),
    }));

    // ticks de estado
    const t1 = window.setTimeout(() => {
      patchChat(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === id ? { ...m, status: "delivered" } : m)),
      }));
      // el contacto empieza a escribir (demo)
      if (chat && chat.type === "dm") setTypingChatId(chatId);
    }, 500);

    // respuesta automatica del contacto (demo)
    const chat = s?.chats.find((c) => c.id === chatId);
    if (chat && chat.type === "dm") {
      const contactId = chat.members[0];
      const pool = REPLIES[contactId] ?? GENERIC_REPLIES;
      const reply = pool[Math.floor(Math.random() * pool.length)];
      const delay = 1200 + Math.random() * 2200;
      const t2 = window.setTimeout(() => {
        setTypingChatId(null);
        patchS((prev) => ({
          ...prev,
          chats: prev.chats.map((c) => {
            if (c.id !== chatId) return c;
            const messages = c.messages.map((m) => (m.from === "me" ? { ...m, status: "read" as const } : m));
            const botMsg: Message = { id: uid("m"), from: contactId, kind: "text", text: reply, time: Date.now() };
            const isActive = chatId === openChatId && document.visibilityState === "visible";
            if (!isActive && prev.prefs.sounds) playTone(prev.prefs.toneMessages);
            return { ...c, messages: [...messages, botMsg], unread: isActive ? 0 : c.unread + 1 };
          }),
        }));
      }, delay);
      timersRef.current.push(t1, t2);
    } else {
      timersRef.current.push(t1);
    }
  }, [openChatId, patchChat, s?.chats]);
  const markRead = useCallback((chatId: ID) => {
    patchChat(chatId, (c) => ({ ...c, unread: 0, messages: c.messages.map((m) => (m.from !== "me" ? { ...m, status: "read" as const } : m)) }));
  }, [patchChat]);

  const reactMsg = useCallback((chatId: ID, msgId: ID, emoji: string) => {
    patchChat(chatId, (c) => ({
      ...c,
      messages: c.messages.map((m) => (m.id === msgId ? { ...m, reaction: m.reaction === emoji ? undefined : emoji } : m)),
    }));
  }, [patchChat]);

  const deleteMsg = useCallback((chatId: ID, msgId: ID) => {
    patchChat(chatId, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== msgId) }));
  }, [patchChat]);

  const createGroup = useCallback((name: string, memberIds: ID[]) => {
    const chat: Chat = {
      id: uid("g-"), type: "group", name, members: memberIds, unread: 0,
      messages: [{ id: uid("m"), from: "me", kind: "system", text: `Creaste el grupo ${name}`, time: Date.now() }],
    };
    patchS((prev) => ({ ...prev, chats: [chat, ...prev.chats] }));
    return chat.id;
  }, []);

  const createChannel = useCallback((name: string, kind: "sales" | "video", description: string) => {
    const grads: [string, string][] = [["#8b5cf6", "#ec4899"], ["#22d3ee", "#8b5cf6"], ["#f97316", "#ec4899"], ["#22c55e", "#22d3ee"]];
    const ch = {
      id: uid("ch-"), name, kind, description, members: 1, joined: true,
      grad: grads[Math.floor(Math.random() * grads.length)],
      products: kind === "sales" ? [] : undefined,
      videos: kind === "video" ? [] : undefined,
      posts: [],
    };
    patchS((prev) => ({ ...prev, channels: [ch as any, ...prev.channels] }));
    return ch.id;
  }, []);

  const toggleJoinChannel = useCallback((id: ID) => {
    patchS((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => (c.id === id ? { ...c, joined: !c.joined, members: c.members + (c.joined ? -1 : 1) } : c)),
    }));
  }, []);

  const buyProduct = useCallback((channelId: ID, productId: ID) => {
    patchS((prev) => {
      const ch = prev.channels.find((c) => c.id === channelId);
      const prod = ch?.products?.find((p) => p.id === productId);
      if (!ch || !prod) return prev;
      const order = { id: uid("ord-"), title: prod.title, price: prod.price, image: prod.image, channel: ch.name, time: Date.now() };
      return { ...prev, orders: [order, ...prev.orders] };
    });
    toast("Pedido confirmado. Te llegara en 2 dias");
  }, [toast]);

  const publishPost = useCallback((text: string, media?: string, mediaKind?: "image" | "video") => {
    const post: Post = { id: uid("p-"), userId: "me", text, media, mediaKind, likes: 0, likedByMe: false, comments: [], time: Date.now() };
    patchS((prev) => ({ ...prev, posts: [post, ...prev.posts] }));
  }, []);

  const likePost = useCallback((id: ID) => {
    patchS((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === id ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p)),
    }));
  }, []);

  const addComment = useCallback((postId: ID, text: string) => {
    patchS((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === postId
        ? { ...p, comments: [...p.comments, { id: uid("cm-"), userId: "me", text, time: Date.now() }] }
        : p)),
    }));
  }, []);

  const addStoryItem = useCallback((item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }) => {
    patchS((prev) => {
      const entry = { id: uid("sti-"), time: Date.now(), ...item };
      const existing = prev.stories.find((st) => st.userId === "me");
      const stories = existing
        ? prev.stories.map((st) => (st.userId === "me" ? { ...st, items: [...st.items, entry] } : st))
        : [...prev.stories, { userId: "me", items: [entry] }];
      return { ...prev, stories };
    });
    toast("Estado publicado");
  }, [toast]);

  const markStorySeen = useCallback((userId: ID, itemId: ID) => {
    patchS((prev) => (prev.seenStories.includes(itemId) ? prev : { ...prev, seenStories: [...prev.seenStories, itemId] }));
  }, []);

  const addCallRecord = useCallback((r: Omit<CallRecord, "id">) => {
    patchS((prev) => ({ ...prev, calls: [{ id: uid("cr-"), ...r }, ...prev.calls] }));
  }, []);

  const matchProfile = useCallback((contactId: ID) => {
    patchS((prev) => {
      if (prev.likedProfiles.includes(contactId)) return prev;
      const contact = prev.contacts.find((c) => c.id === contactId);
      if (!contact) return prev;
      const newChat: Chat = {
        id: uid("c-"), type: "dm", members: [contactId], unread: 0,
        messages: [{ id: uid("m"), from: contactId, kind: "text", text: "Hey, que bueno que nos conectamos", time: Date.now() }],
      };
      const updatedContacts = prev.contacts.map((c) => (c.id === contactId ? { ...c, matched: true } : c));
      const alreadyChat = prev.chats.some((c) => c.type === "dm" && c.members[0] === contactId);
      return {
        ...prev,
        likedProfiles: [...prev.likedProfiles, contactId],
        contacts: updatedContacts,
        chats: alreadyChat ? prev.chats : [newChat, ...prev.chats],
      };
    });
    toast("Es un match. Ya pueden chatear");
  }, [toast]);

  const passProfile = useCallback((contactId: ID) => {
    patchS((prev) => (prev.passedProfiles.includes(contactId) ? prev : { ...prev, passedProfiles: [...prev.passedProfiles, contactId] }));
  }, []);

  const finishOnboarding = useCallback((name: string) => {
    patchS((prev) => ({
      ...prev,
      onboarded: true,
      verified: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
      ageConfirmed: true,
      phone: prev.phone || "+52 55 0000 0000",
      me: { ...prev.me, name: name.trim() || "Invitado", handle: "@tu" },
    }));
  }, []);

  const register = useCallback((data: { phone: string; name: string; permissions?: Partial<State["permissions"]> }) => {
    patchS((prev) => ({
      ...prev,
      onboarded: true,
      verified: true,
      acceptedTerms: true,
      acceptedPrivacy: true,
      ageConfirmed: true,
      registeredAt: Date.now(),
      phone: data.phone,
      permissions: { ...prev.permissions, ...(data.permissions ?? {}) },
      me: { ...prev.me, name: data.name.trim() || "Invitado", handle: "@" + (data.name.trim().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "tu") },
    }));
    toast("Cuenta creada. Bienvenido a Hey U!");
  }, [toast]);

  const setPref = useCallback((patch: Partial<Prefs>) => {
    patchS((prev) => {
      let accent = prev.accent;
      if (patch.theme) {
        // Al cambiar de combinación, el acento vuelve al del tema elegido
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

  const changeNumber = useCallback((phone: string) => {
    patchS((prev) => ({ ...prev, phone }));
    toast("Número actualizado y verificado");
  }, [toast]);

  const acceptTerms = useCallback(() => {
    patchS((prev) => ({ ...prev, acceptedTerms: true, acceptedPrivacy: true }));
  }, []);

  const blockContact = useCallback((id: ID) => {
    patchS((prev) => (prev.blocked.includes(id) ? prev : { ...prev, blocked: [...prev.blocked, id] }));
    toast("Contacto bloqueado");
  }, [toast]);

  const unblockContact = useCallback((id: ID) => {
    patchS((prev) => ({ ...prev, blocked: prev.blocked.filter((x) => x !== id) }));
    toast("Contacto desbloqueado");
  }, [toast]);

  // Guarda contactos reales importados de la agenda del teléfono (sin duplicar)
  const addImportedContacts = useCallback((list: { name: string; phone: string }[]) => {
    const norm = (p: string) => (p || "").replace(/\D/g, "");
    const grads: [string, string][] = [
      ["#8b5cf6", "#22d3ee"], ["#f97316", "#facc15"], ["#22c55e", "#3b82f6"],
      ["#ec4899", "#8b5cf6"], ["#3b82f6", "#22d3ee"], ["#f43f5e", "#f97316"],
    ];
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
        grad: grads[fresh.length % grads.length],
        bio: "Invitado a Hey U!",
        onHeyU: false,
      });
    }
    if (fresh.length > 0) {
      patchS((prev) => ({ ...prev, contacts: [...fresh, ...prev.contacts] }));
    }
    return fresh.length;
  }, [s, patchS]);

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

  const removeDevice = useCallback((id: ID) => {
    patchS((prev) => ({ ...prev, devices: prev.devices.filter((d) => d.id !== id) }));
    toast("Sesión cerrada en el dispositivo");
  }, [toast]);

  const toggleConnectedApp = useCallback((id: ID) => {
    patchS((prev) => {
      const app = prev.connectedApps.find((a) => a.id === id);
      const nowOn = !app?.enabled;
      return {
        ...prev,
        connectedApps: prev.connectedApps.map((a) => (a.id === id ? { ...a, enabled: nowOn } : a)),
        apiCalls: prev.apiCalls + (nowOn ? Math.floor(30 + Math.random() * 120) : 0),
      };
    });
    toast("Integración actualizada");
  }, [toast]);

  const regenApiKey = useCallback(() => {
    patchS((prev) => ({ ...prev, apiKey: "huk_live_" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12) }));
    toast("Nueva API key generada");
  }, [toast]);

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

  const updateMe = useCallback((patch: Partial<State["me"]>) => {
    patchS((prev) => ({ ...prev, me: { ...prev.me, ...patch } }));
  }, []);

  const setAccent = useCallback((c: string) => patchS((prev) => ({ ...prev, accent: c })), []);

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
    installPrompt: null, setInstallPrompt: () => {},
    deferredInstall, askInstall,
    register, finishOnboarding, updateMe, setAccent, setPref, setPermission, changeNumber, acceptTerms,
    blockContact, unblockContact, addImportedContacts, addEvent, deleteEvent, toggleGoing,
    removeDevice, toggleConnectedApp, regenApiKey, starMsg, unstarMsg, setParental,
    contactById, chatTitle, chatOfContact,
    sendMessage, markRead, reactMsg, deleteMsg,
    createGroup, createChannel, toggleJoinChannel, buyProduct,
    publishPost, likePost, addComment,
    addStoryItem, markStorySeen, addCallRecord,
    matchProfile, passProfile, resetApp,
    } as StoreCtx;
  }, [
    s, now, tab, openChatId, openChannelId, call, storyView, typingChatId, camera, profileOpen, settingsOpen,
    toasts, toast, deferredInstall, askInstall, register, finishOnboarding, updateMe, setAccent, setPref,
    setPermission, changeNumber, acceptTerms, blockContact, unblockContact, addImportedContacts, addEvent, deleteEvent, toggleGoing,
    removeDevice, toggleConnectedApp, regenApiKey, starMsg, unstarMsg, setParental,
    contactById, chatTitle, chatOfContact, sendMessage, markRead, reactMsg, deleteMsg,
    createGroup, createChannel, toggleJoinChannel, buyProduct, publishPost, likePost,
    addComment, addStoryItem, markStorySeen, addCallRecord, matchProfile, passProfile, resetApp,
    openCamera, closeCamera,
  ]);

  if (!value) {
    // Pantalla de carga mientras el estado se prepara en el navegador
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
