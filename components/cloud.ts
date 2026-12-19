// ============================================================
// Capa de nube de Hey U!: autenticación real (correo + teléfono)
// y base de datos compartida en tiempo real (Cloud Firestore).
// Toda la app conversa con este módulo; la UI nunca habla directo
// con Firebase.
// ============================================================
"use client";
import { getApps, getApp, initializeApp } from "firebase/app";
import {
  RecaptchaVerifier, connectAuthEmulator, createUserWithEmailAndPassword, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPhoneNumber,
  signOut, getAuth, type Auth, type ConfirmationResult,
} from "firebase/auth";
import {
  addDoc, arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc,
  getDoc, getDocs, getFirestore, increment, limit, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch,
  type Firestore,
} from "firebase/firestore";
import { logError } from "./autorepair";
import { FIREBASE_CONFIG, PHONE_HASH_SALT, PHONE_ENABLED, fbConfigured, USE_EMULATOR, RTC_ICE_SERVERS, PLATFORM_PAYMENT } from "./firebase-config";
import { paymentInstructionsText } from "./commerce";
import { uid as localUid } from "./data";
import type { CatalogProduct, Channel, Chat, Contact, ID, Message, Order, OrderStatus, Post, Story, StoryItem, LiveState } from "./types";

// ---------- Inicialización perezosa ----------
let _auth: Auth | null = null;
let _db: Firestore | null = null;

export function fb(): { auth: Auth; db: Firestore } | null {
  if (!fbConfigured || typeof window === "undefined") return null;
  if (!_auth) {
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    _auth = getAuth(app);
    _db = getFirestore(app);
    if (USE_EMULATOR) {
      // Laboratorio local: usa los emuladores de Firebase (no toca la nube real)
      connectAuthEmulator(_auth, "http://localhost:9099");
      connectFirestoreEmulator(_db, "localhost", 8080);
    }
  }
  return { auth: _auth!, db: _db! };
}

export function phoneReady(): boolean {
  return fbConfigured && PHONE_ENABLED;
}

// ============================================================
// SUSCRIPCIONES RESILIENTES (agente autorreparador)
// Si un onSnapshot falla (red, índice, permisos), se reintenta
// solo con espera exponencial hasta 5 veces. La app nunca queda
// “muerta” por una caída momentánea de la conexión.
// ============================================================
function resilientSubscribe(setup: (retry: () => void) => () => void, maxTries = 5): () => void {
  let unsub: (() => void) | null = null;
  let tries = 0;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const retry = () => {
    if (stopped) return;
    tries += 1;
    if (tries > maxTries) {
      logError("snapshot", `suscripción agotó ${maxTries} reintentos`);
      return;
    }
    const delay = Math.min(1200 * Math.pow(2, tries - 1), 15000);
    timer = setTimeout(() => { if (!stopped) unsub = setup(retry); }, delay);
  };
  unsub = setup(retry);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    try { unsub?.(); } catch { /* */ }
  };
}

// Gancho de depuración SOLO en modo laboratorio
if (USE_EMULATOR && typeof window !== "undefined") {
  (window as any).__heyuCloud = {
    getUser, linkFriends, getUserByInviteCode, processInviteCode,
    matchPhoneContacts, sendMessageCloud, currentAuthUid,
  };
}

// ---------- Utilidades ----------
export function tsMillis(v: any): number {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (typeof v?.toMillis === "function") return v.toMillis();
  if (v.seconds) return v.seconds * 1000;
  return 0;
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function normPhone(p: string): string {
  let d = (p || "").replace(/\D/g, "");
  if (d.length === 10) d = "52" + d; // México
  return d;
}

// Comprime una imagen (dataURL) para que quepa en un documento de Firestore
export function compressImage(dataUrl: string, maxW = 1080, targetKB = 380): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      if (!ctx) { resolve(dataUrl); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.72;
      let out = c.toDataURL("image/jpeg", q);
      while (out.length > targetKB * 1024 * 1.37 && q > 0.3) {
        q -= 0.14;
        out = c.toDataURL("image/jpeg", q);
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

// ---------- Tipos internos ----------
export interface UserProfile {
  uid: ID; name: string; handle: string; grad: [string, string];
  photo?: string; bio?: string; email?: string; phone?: string;
  inviteCode: string; createdAt: number; lastSeen: number;
}

// ---------- Autenticación ----------
export function onAuth(cb: (user: { uid: string; email?: string; phone?: string } | null) => void): () => void {
  const f = fb();
  if (!f) { cb(null); return () => {}; }
  return onAuthStateChanged(f.auth, (u) => {
    cb(u ? { uid: u.uid, email: u.email ?? undefined, phone: u.phoneNumber ?? undefined } : null);
  });
}

export function currentAuthUid(): string | null {
  return fb()?.auth?.currentUser?.uid ?? null;
}

export async function registerEmail(email: string, password: string): Promise<{ uid: string }> {
  const f = fb(); if (!f) throw new Error("Sin configuración de Firebase");
  const cred = await createUserWithEmailAndPassword(f.auth, email.trim(), password);
  return { uid: cred.user.uid };
}

export async function loginEmail(email: string, password: string): Promise<{ uid: string }> {
  const f = fb(); if (!f) throw new Error("Sin configuración de Firebase");
  const cred = await signInWithEmailAndPassword(f.auth, email.trim(), password);
  return { uid: cred.user.uid };
}

export async function resetPassword(email: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin configuración de Firebase");
  await sendPasswordResetEmail(f.auth, email.trim());
}

export async function startPhoneAuth(phoneE164: string): Promise<ConfirmationResult> {
  const f = fb(); if (!f) throw new Error("Sin configuración de Firebase");
  if (!(window as any)._heyuRecaptcha) {
    (window as any)._heyuRecaptcha = new RecaptchaVerifier(f.auth, "recaptcha-slot", { size: "invisible" });
  }
  return signInWithPhoneNumber(f.auth, phoneE164, (window as any)._heyuRecaptcha);
}

export async function confirmPhoneCode(conf: ConfirmationResult, code: string): Promise<{ uid: string }> {
  const res = await conf.confirm(code);
  return { uid: res.user.uid };
}

export async function signOutCloud(): Promise<void> {
  const f = fb(); if (!f) return;
  await signOut(f.auth);
}

export async function deleteMyAccount(): Promise<void> {
  const f = fb(); if (!f) return;
  const u = f.auth.currentUser;
  if (!u) return;
  try { await deleteDoc(doc(f.db, "users", u.uid)); } catch { /* best-effort */ }
  try { await u.delete(); } catch { /* requiere login reciente */ }
}

// ---------- Perfiles de usuario ----------
// Código de invitación legible: 6 caracteres mayúsculos sin confundir (sin 0/O, 1/I/L)
function genInviteCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

export async function ensureUserDoc(profile: {
  uid: ID; name: string; handle: string; grad: [string, string]; photo?: string; bio?: string;
  email?: string; phone?: string;
}): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin configuración de Firebase");
  const ref = doc(f.db, "users", profile.uid);
  const snap = await getDoc(ref);
  const exists = snap.exists();
  const inviteCode = exists
    ? ((snap.data() as any).inviteCode as string) || genInviteCode()
    : genInviteCode();
  const data: any = {
    uid: profile.uid,
    name: profile.name,
    handle: profile.handle,
    grad: profile.grad,
    inviteCode,
    updatedAt: serverTimestamp(),
  };
  if (profile.photo) data.photo = profile.photo;
  if (profile.bio) data.bio = profile.bio;
  if (profile.email) data.email = profile.email;
  if (profile.phone) data.phone = profile.phone;
  if (!exists) {
    data.createdAt = serverTimestamp();
    data.lastSeen = serverTimestamp();
    await setDoc(ref, data);
  } else {
    await setDoc(ref, data, { merge: true });
  }
  // Directorio de teléfonos (privado: solo el hash, nunca el número)
  if (profile.phone) {
    const hash = await sha256(normPhone(profile.phone) + PHONE_HASH_SALT);
    await setDoc(doc(f.db, "directory", hash), { uid: profile.uid, at: serverTimestamp() }, { merge: true });
  }
  // Código de invitación propio
  await setDoc(doc(f.db, "invites", inviteCode), { uid: profile.uid, at: serverTimestamp() }, { merge: true });
  return inviteCode;
}

export async function heartbeat(uid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await setDoc(doc(f.db, "users", uid), { lastSeen: serverTimestamp() }, { merge: true }); } catch { /* */ }
}

export async function updateUser(uid: ID, patch: { name?: string; bio?: string; photo?: string }): Promise<void> {
  const f = fb(); if (!f) return;
  // Firestore rechaza valores undefined: filtra campos vacíos
  const clean: any = {};
  for (const [k, v] of Object.entries(patch)) if (v !== undefined && v !== null && v !== "") clean[k] = v;
  if (Object.keys(clean).length === 0) return;
  clean.updatedAt = serverTimestamp();
  try { await setDoc(doc(f.db, "users", uid), clean, { merge: true }); } catch { /* */ }
}

export async function getUser(uid: ID): Promise<UserProfile | null> {
  const f = fb(); if (!f) return null;
  const snap = await getDoc(doc(f.db, "users", uid));
  if (!snap.exists()) return null;
  const d = snap.data() as any;
  return {
    uid: d.uid, name: d.name ?? "Usuario", handle: d.handle ?? "user", grad: d.grad ?? ["#8b5cf6", "#ec4899"],
    photo: d.photo, bio: d.bio, email: d.email, phone: d.phone,
    inviteCode: d.inviteCode ?? "", createdAt: tsMillis(d.createdAt), lastSeen: tsMillis(d.lastSeen),
  };
}

export async function getUserByInviteCode(code: string): Promise<UserProfile | null> {
  const f = fb(); if (!f) return null;
  const raw = code.trim();
  if (!raw) return null;
  // Acepta el código tal cual, en mayúsculas o minúsculas
  const variants = Array.from(new Set([raw, raw.toUpperCase(), raw.toLowerCase()]));
  for (const v of variants) {
    const snap = await getDoc(doc(f.db, "invites", v));
    if (snap.exists()) return getUser(snap.data().uid);
  }
  return null;
}

// ¿Llegaron con un enlace de invitación? (?inv=CODIGO) Conecta y limpia la URL.
export async function processInviteCode(myUid: ID): Promise<boolean> {
  try {
    const invCode = new URLSearchParams(window.location.search).get("inv");
    if (!invCode) return false;
    const inviter = await getUserByInviteCode(invCode);
    if (inviter && inviter.uid !== myUid) {
      await linkFriends(myUid, inviter.uid);
      window.history.replaceState({}, "", window.location.pathname);
      return true;
    }
  } catch { /* sin invitación */ }
  return false;
}

// ---------- Contactos (amigos reales) ----------
function toContact(d: any): Contact {
  const seen = tsMillis(d.lastSeen);
  return {
    id: d.uid,
    name: d.name ?? "Usuario",
    handle: "@" + (d.handle ?? "user").replace("@", ""),
    phone: d.phone,
    photo: d.photo,
    grad: d.grad ?? ["#8b5cf6", "#ec4899"],
    bio: d.bio ?? "",
    online: seen > Date.now() - 120_000,
    lastSeenMin: seen ? Math.floor((Date.now() - seen) / 60_000) : 9999,
    onHeyU: true,
  };
}

export function subscribeContacts(myUid: ID, cb: (contacts: Contact[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    return onSnapshot(collection(f.db, "users", myUid, "contacts"), (snap) => {
      triesOk();
      cb(snap.docs.map((d) => toContact({ uid: d.id, ...d.data() })));
    }, (e) => { logError("snapshot", "contacts", e?.message); cb([]); retry(); });
  });
}

// Contador de suscripciones recuperadas (para diagnóstico en Ajustes)
let _recovered = 0;
function triesOk() { _recovered += 1; }
export function cloudRecoveredCount(): number { return _recovered; }

// Conecta mutuamente a dos usuarios (invitación aceptada, chat nuevo, etc.)
export async function linkFriends(a: ID, b: ID): Promise<void> {
  const f = fb(); if (!f) return;
  const [ua, ub] = await Promise.all([getUser(a), getUser(b)]);
  if (!ua || !ub) return;
  await setDoc(doc(f.db, "users", a, "contacts", b), {
    uid: b, name: ub.name, handle: ub.handle, grad: ub.grad,
    photo: ub.photo ?? null, phone: ub.phone ?? null, bio: ub.bio ?? "",
    addedAt: serverTimestamp(),
  }, { merge: true });
  await setDoc(doc(f.db, "users", b, "contacts", a), {
    uid: a, name: ua.name, handle: ua.handle, grad: ua.grad,
    photo: ua.photo ?? null, phone: ua.phone ?? null, bio: ua.bio ?? "",
    addedAt: serverTimestamp(),
  }, { merge: true });
}

// ¿Quiénes de mi agenda ya tienen Hey U? (por hash de teléfono)
export async function matchPhoneContacts(list: { name: string; phone: string }[]): Promise<Contact[]> {
  const f = fb(); if (!f) return [];
  const found: Contact[] = [];
  const seen = new Set<string>();
  const me = currentAuthUid();
  for (const item of list.slice(0, 150)) {
    const d = normPhone(item.phone);
    if (d.length < 9 || seen.has(d)) continue;
    seen.add(d);
    const hash = await sha256(d + PHONE_HASH_SALT);
    const snap = await getDoc(doc(f.db, "directory", hash));
    if (snap.exists()) {
      const u = await getUser(snap.data().uid);
      if (u && u.uid !== me) found.push(toContact(u));
    }
  }
  return found;
}

// ---------- Chats en tiempo real ----------
export function dmIdFor(a: ID, b: ID): string {
  return [a, b].sort().join("__");
}

function chatFromDoc(id: string, d: any, myUid: ID): Chat {
  const lastRead = d.lastRead ?? {};
  const lastAt = tsMillis(d.lastAt);
  const unread = d.lastFrom && d.lastFrom !== myUid && lastAt > (tsMillis(lastRead[myUid]) || 0) ? 1 : 0;
  return {
    id,
    type: d.type ?? "dm",
    name: d.name,
    members: (d.members ?? []).filter((x: string) => x !== myUid),
    messages: [],
    unread,
    lastTime: lastAt,
    lastText: d.lastText ?? "",
    lastFrom: d.lastFrom ?? "",
  } as Chat;
}

export function subscribeChats(myUid: ID, cb: (chats: Chat[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "chats"), where("members", "array-contains", myUid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => chatFromDoc(d.id, d.data(), myUid));
      list.sort((a: Chat, b: Chat) => (b.lastTime ?? 0) - (a.lastTime ?? 0));
      cb(list);
    }, (e) => { logError("snapshot", "chats", e?.message); cb([]); retry(); });
  });
}

function msgFromDoc(id: string, d: any): Message {
  return {
    id,
    from: d.from,
    kind: d.kind ?? "text",
    text: d.text,
    media: d.media,
    durationSec: d.durationSec,
    file: d.file,
    loc: d.loc,
    contactRef: d.contactRef,
    link: d.link,
    product: d.product,
    order: d.order,
    time: tsMillis(d.at) || Date.now(),
    expiresAt: tsMillis(d.expiresAt) || undefined,
    reaction: d.reaction,
    edited: !!d.edited,
    status: "read",
  } as Message;
}

export function subscribeMessages(chatId: ID, cb: (msgs: Message[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "chats", chatId, "messages"), orderBy("at", "desc"), limit(120));
    return onSnapshot(q, (snap) => {
      const msgs = snap.docs.map((d) => msgFromDoc(d.id, d.data())).reverse();
      const now = Date.now();
      cb(msgs.filter((m: Message) => !m.expiresAt || m.expiresAt > now));
    }, (e) => { logError("snapshot", "messages", e?.message); cb([]); retry(); });
  });
}

// Borra mensajes temporales vencidos de un chat (se llama al abrir el chat)
export async function cleanupExpired(chatId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    const q = query(collection(f.db, "chats", chatId, "messages"), where("expiresAt", "<", new Date()), limit(50));
    const snap = await getDocs(q);
    for (const d of snap.docs) await deleteDoc(doc(f.db, "chats", chatId, "messages", d.id));
  } catch { /* sin índice o sin mensajes vencidos */ }
}

const TTL_HOURS: Record<string, number> = { off: 0, "24h": 24, "7d": 168, "90d": 2160 };

export async function sendMessageCloud(chat: Chat, myUid: ID, msg: Partial<Message>, temporaryMsgs: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const members = [myUid, ...chat.members];
  const lastLabel = msg.text
    ?? (msg.kind === "image" ? "Foto" : msg.kind === "video" ? "Video" : msg.kind === "audio" ? "Nota de voz"
      : msg.kind === "file" ? `Archivo: ${msg.file?.name ?? ""}` : msg.kind === "order" ? "Pedido Hey U! Shop" : "Mensaje");
  await setDoc(doc(f.db, "chats", chat.id), {
    type: chat.type,
    members,
    name: chat.name ?? null,
    lastFrom: myUid,
    lastText: lastLabel.slice(0, 90),
    lastAt: serverTimestamp(),
  }, { merge: true });
  const ttl = TTL_HOURS[temporaryMsgs] ?? 0;
  const at = new Date();
  const data: any = { from: myUid, kind: msg.kind ?? "text", at };
  if (msg.text) data.text = msg.text;
  if (msg.media) data.media = msg.media;
  if (msg.durationSec) data.durationSec = msg.durationSec;
  if (msg.file) data.file = msg.file;
  if (msg.loc) data.loc = msg.loc;
  if (msg.contactRef) data.contactRef = msg.contactRef;
  if (msg.link) data.link = msg.link;
  if (msg.product) data.product = msg.product;
  if (msg.order) data.order = msg.order;
  if (ttl > 0) data.expiresAt = new Date(at.getTime() + ttl * 3_600_000);
  await addDoc(collection(f.db, "chats", chat.id, "messages"), data);
  // Los DM crean amistad mutua
  if (chat.type === "dm") {
    for (const other of chat.members) {
      if (other !== PLATFORM_UID) await linkFriends(myUid, other);
    }
  }
}

export async function markReadCloud(chatId: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "chats", chatId), { [`lastRead.${myUid}`]: serverTimestamp() }); } catch { /* */ }
}

export async function reactMsgCloud(chatId: ID, msgId: ID, emoji: string): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await updateDoc(doc(f.db, "chats", chatId, "messages", msgId), { reaction: emoji || deleteField() });
  } catch { /* */ }
}

export async function deleteMsgCloud(chatId: ID, msgId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "chats", chatId, "messages", msgId)); } catch { /* */ }
}

// Vista previa de la lista de chats (se usa al borrar el último mensaje)
export async function setChatPreviewCloud(chatId: ID, lastFrom: ID, label: string): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await setDoc(doc(f.db, "chats", chatId), { lastFrom, lastText: label.slice(0, 90), lastAt: serverTimestamp() }, { merge: true });
  } catch { /* */ }
}

// Edición de mensajes: el autor corrige su texto; la nube marca "edited"
export async function editMsgCloud(chatId: ID, msgId: ID, text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "chats", chatId, "messages", msgId), { text, edited: true });
}

// ============ Editar y borrar en todo (feed, historias, canales) ============
export async function editPostCloud(postId: ID, text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "posts", postId), { text, edited: true });
}

export async function deletePostCloud(postId: ID, media?: string): Promise<void> {
  const f = fb(); if (!f) return;
  // Comentarios primero (mejor esfuerzo, uno por uno: los ajenos se quedan)
  try {
    const cs = await getDocs(collection(f.db, "posts", postId, "comments"));
    for (const d of cs.docs.slice(0, 100)) {
      try { await deleteDoc(d.ref); } catch { /* comentario de otro autor */ }
    }
  } catch { /* */ }
  try { await deleteDoc(doc(f.db, "posts", postId)); } catch { /* */ }
  if (media) {
    const { deleteMedia } = await import("./storage");
    void deleteMedia(media);
  }
}

export async function editCommentCloud(postId: ID, commentId: ID, text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "posts", postId, "comments", commentId), { text, edited: true });
}

export async function deleteCommentCloud(postId: ID, commentId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await deleteDoc(doc(f.db, "posts", postId, "comments", commentId));
    await updateDoc(doc(f.db, "posts", postId), { commentsCount: increment(-1) });
  } catch { /* */ }
}

export async function editStoryCloud(storyId: ID, text: string, bg?: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const patch: any = { text, edited: true };
  if (bg) patch.bg = bg;
  await updateDoc(doc(f.db, "stories", storyId), patch);
}

export async function deleteStoryCloud(storyId: ID, media?: string): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "stories", storyId)); } catch { /* */ }
  if (media) {
    const { deleteMedia } = await import("./storage");
    void deleteMedia(media);
  }
}

export async function editChannelMsgCloud(channelId: ID, msgId: ID, text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "channels", channelId, "messages", msgId), { text, edited: true });
}

export async function deleteChannelMsgCloud(channelId: ID, msgId: ID, media?: string): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "channels", channelId, "messages", msgId)); } catch { /* */ }
  if (media) {
    const { deleteMedia } = await import("./storage");
    void deleteMedia(media);
  }
}

export async function createGroupCloud(name: string, memberUids: ID[], myUid: ID): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = await addDoc(collection(f.db, "chats"), {
    type: "group",
    name,
    members: [myUid, ...memberUids],
    createdBy: myUid,
    createdAt: serverTimestamp(),
  });
  for (const m of memberUids) await linkFriends(myUid, m);
  return ref.id;
}

// ---------- Feed ----------
function postFromDoc(id: string, d: any, myUid: ID): Post {
  const likes: string[] = d.likes ?? [];
  return {
    id,
    userId: d.uid,
    userName: d.name ?? "",
    userGrad: d.grad ?? ["#8b5cf6", "#ec4899"],
    text: d.text ?? "",
    media: d.media,
    mediaKind: d.mediaKind,
    likes: likes.length,
    likedByMe: likes.includes(myUid),
    comments: [],
    commentsCount: d.commentsCount ?? 0,
    edited: !!d.edited,
    time: tsMillis(d.at),
  } as Post;
}

export function subscribePosts(myUid: ID, cb: (posts: Post[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "posts"), orderBy("at", "desc"), limit(80));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => postFromDoc(d.id, d.data(), myUid)));
    }, (e) => { logError("snapshot", "posts", e?.message); cb([]); retry(); });
  });
}

export async function publishPostCloud(myUid: ID, name: string, grad: [string, string], text: string, media?: string, mediaKind?: "image" | "video"): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const data: any = { uid: myUid, name, grad, text, at: serverTimestamp(), likes: [], commentsCount: 0 };
  if (media) { data.media = media; data.mediaKind = mediaKind ?? "image"; }
  await addDoc(collection(f.db, "posts"), data);
}

export async function likePostCloud(postId: ID, myUid: ID, like: boolean): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "posts", postId), { likes: like ? arrayUnion(myUid) : arrayRemove(myUid) });
}

export function subscribeComments(postId: ID, cb: (comments: any[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "posts", postId, "comments"), orderBy("at", "asc"));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => ({
        id: d.id, userId: d.data().uid, userName: d.data().name ?? "", userGrad: d.data().grad,
        text: d.data().text ?? "", time: tsMillis(d.data().at), edited: !!d.data().edited,
      })));
    }, (e) => { logError("snapshot", "comments", e?.message); retry(); });
  });
}

export async function addCommentCloud(postId: ID, myUid: ID, name: string, grad: [string, string], text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await addDoc(collection(f.db, "posts", postId, "comments"), { uid: myUid, name, grad, text, at: serverTimestamp() });
  await updateDoc(doc(f.db, "posts", postId), { commentsCount: increment(1) });
}

// ---------- Historias (24 h) ----------
function storyItemFromDoc(id: string, d: any): StoryItem {
  return { id, kind: d.kind ?? "text", src: d.media, text: d.text, bg: d.bg, time: tsMillis(d.at), seen: false, edited: !!d.edited };
}

export function subscribeStories(cb: (stories: Story[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "stories"), where("expiresAt", ">", new Date()));
    return onSnapshot(q, (snap) => {
      const byUser = new Map<string, Story>();
      for (const d of snap.docs) {
        const data = d.data();
        const key = data.uid;
        if (!byUser.has(key)) byUser.set(key, { userId: key, userName: data.name ?? "", userGrad: data.grad, items: [] });
        byUser.get(key)!.items.push(storyItemFromDoc(d.id, data));
      }
      for (const st of byUser.values()) st.items.sort((a, b) => a.time - b.time);
      cb(Array.from(byUser.values()));
    }, (e) => { logError("snapshot", "stories", e?.message); cb([]); retry(); });
  });
}

export async function addStoryCloud(myUid: ID, name: string, grad: [string, string], item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const at = new Date();
  const data: any = { uid: myUid, name, grad, kind: item.kind, at, expiresAt: new Date(at.getTime() + 86_400_000), seenBy: [] };
  if (item.text) data.text = item.text;
  if (item.bg) data.bg = item.bg;
  if (item.src) data.media = item.src;
  await addDoc(collection(f.db, "stories"), data);
}

export async function markStorySeenCloud(storyItemIds: string[], myUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  const batch = writeBatch(f.db);
  for (const id of storyItemIds) batch.update(doc(f.db, "stories", id), { seenBy: arrayUnion(myUid) });
  try { await batch.commit(); } catch { /* */ }
}

// ---------- Canales ----------
function channelFromDoc(id: string, d: any, myUid: ID): Channel {
  const members: string[] = d.members ?? [];
  const live = d.live && d.live.active ? {
    active: true,
    hostUid: d.live.hostUid ?? "",
    hostName: d.live.hostName ?? "",
    title: d.live.title ?? "",
    startedAt: tsMillis(d.live.startedAt),
    viewers: d.live.viewers ?? 0,
    featuredProductId: d.live.featuredProductId ?? undefined,
  } : null;
  return {
    id,
    name: d.name ?? "Canal",
    kind: "general",
    grad: d.grad ?? ["#8b5cf6", "#ec4899"],
    members: members.length,
    memberUids: members,
    joined: members.includes(myUid),
    description: d.bio ?? "",
    ownerId: d.ownerId ?? "",
    ownerName: d.ownerName ?? "",
    verified: false,
    hasCatalog: Boolean(d.hasCatalog),
    live,
    lastContent: d.lastContent ?? "",
    posts: [],
  } as Channel;
}

export function subscribeChannels(myUid: ID, cb: (channels: Channel[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "channels"), orderBy("createdAt", "desc"), limit(60));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => channelFromDoc(d.id, d.data(), myUid)));
    }, (e) => { logError("snapshot", "channels", e?.message); cb([]); retry(); });
  });
}

export async function createChannelCloud(myUid: ID, name: string, bio: string, grad: [string, string], ownerName: string): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = await addDoc(collection(f.db, "channels"), {
    name, bio, grad, ownerId: myUid, ownerName,
    members: [myUid], membersCount: 1, createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function toggleJoinChannelCloud(channelId: ID, myUid: ID, join: boolean): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId), {
    members: join ? arrayUnion(myUid) : arrayRemove(myUid),
    membersCount: increment(join ? 1 : -1),
  });
}

export interface ChannelMsg {
  id: string;
  uid: string;
  name: string;
  grad?: [string, string];
  text: string;
  kind: "text" | "image" | "video" | "file" | "link" | "product";
  media?: string;
  file?: { name: string; size: string; mime: string };
  link?: { url: string; title: string; desc?: string; image?: string };
  productId?: string;
  edited?: boolean;
  time: number;
}

export function subscribeChannelMessages(channelId: ID, cb: (msgs: ChannelMsg[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "channels", channelId, "messages"), orderBy("at", "desc"), limit(80));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id, uid: x.uid, name: x.name ?? "", grad: x.grad,
          text: x.text ?? "", kind: x.kind ?? "text", media: x.media,
          file: x.file, link: x.link, productId: x.productId,
          edited: !!x.edited,
          time: tsMillis(x.at),
        };
      }).reverse());
    }, (e) => { logError("snapshot", "channelMessages", e?.message); cb([]); retry(); });
  });
}

export interface ChannelPostData {
  text: string;
  kind?: ChannelMsg["kind"];
  media?: string;
  file?: { name: string; size: string; mime: string };
  link?: { url: string; title: string; desc?: string; image?: string };
  productId?: string;
}

export async function postToChannelCloud(channelId: ID, myUid: ID, name: string, grad: [string, string], data: ChannelPostData): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const payload: any = { uid: myUid, name, grad, text: data.text, kind: data.kind ?? "text", at: serverTimestamp() };
  if (data.media) payload.media = data.media;
  if (data.file) payload.file = data.file;
  if (data.link) payload.link = data.link;
  if (data.productId) payload.productId = data.productId;
  await addDoc(collection(f.db, "channels", channelId, "messages"), payload);
}

// Actualiza la tarjeta "último contenido" del canal para la lista
export async function touchChannelLast(channelId: ID, text: string): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "channels", channelId), { lastContent: text.slice(0, 90), lastAt: serverTimestamp() }); } catch { /* */ }
}

// ============ Catálogo de productos (canal vendedor) ============
export function subscribeProducts(channelId: ID, cb: (products: CatalogProduct[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "channels", channelId, "products"), orderBy("createdAt", "desc"), limit(120));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id, title: x.title ?? "Producto", price: x.price ?? 0, image: x.image,
          desc: x.desc ?? "", stock: x.stock ?? -1, active: x.active ?? true,
          promoteInLive: x.promoteInLive ?? false, createdAt: tsMillis(x.createdAt),
        };
      }));
    }, (e) => { logError("snapshot", "products", e?.message); cb([]); retry(); });
  });
}

export async function addProductCloud(channelId: ID, product: Omit<CatalogProduct, "id" | "createdAt">): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = await addDoc(collection(f.db, "channels", channelId, "products"), {
    title: product.title, price: product.price, image: product.image ?? null,
    desc: product.desc ?? "", stock: product.stock ?? -1, active: true,
    promoteInLive: product.promoteInLive ?? false, createdAt: serverTimestamp(),
  });
  await updateDoc(doc(f.db, "channels", channelId), { hasCatalog: true });
  return ref.id;
}

export async function updateProductCloud(channelId: ID, productId: ID, patch: Partial<CatalogProduct>): Promise<void> {
  const f = fb(); if (!f) return;
  const clean: any = {};
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) clean[k] = v;
  try { await updateDoc(doc(f.db, "channels", channelId, "products", productId), clean); } catch { /* */ }
}

export async function deleteProductCloud(channelId: ID, productId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "channels", channelId, "products", productId)); } catch { /* */ }
}

// Productos marcados con "promocionar en directo"
export async function setPromotedProducts(channelId: ID, productIds: ID[], featuredId?: ID): Promise<void> {
  const f = fb(); if (!f) return;
  const batch = writeBatch(f.db);
  batch.update(doc(f.db, "channels", channelId), { featuredProductId: featuredId ?? null });
  try { await batch.commit(); } catch { /* */ }
}

// ============ Directos (WebRTC + señalización Firestore) ============
export async function startLiveCloud(channelId: ID, myUid: ID, hostName: string, title: string, featuredProductId?: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "channels", channelId), {
    live: {
      active: true, hostUid: myUid, hostName, title: title.slice(0, 80),
      startedAt: serverTimestamp(), viewers: 0, featuredProductId: featuredProductId ?? null,
    },
  });
}

export async function stopLiveCloud(channelId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId), {
    live: { active: false, hostUid: "", startedAt: null, viewers: 0, featuredProductId: null },
  });
  await clearLiveViewers(channelId);
}

export async function setFeaturedProduct(channelId: ID, productId: ID | null): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "channels", channelId), { "live.featuredProductId": productId }); } catch { /* */ }
}

export function subscribeLive(channelId: ID, cb: (live: LiveState | null) => void): () => void {
  const f = fb(); if (!f) { cb(null); return () => {}; }
  return onSnapshot(doc(f.db, "channels", channelId), (snap) => {
    const live = channelFromDoc(channelId, snap.data() ?? {}, "").live;
    cb(live ?? null);
  }, () => cb(null));
}

// Presencia en la audiencia: documentos con latido de 10 s
export function joinLiveAudience(channelId: ID, myUid: ID): { beat: () => Promise<void>; leave: () => Promise<void> } {
  const f = fb(); if (!f) return { beat: async () => {}, leave: async () => {} };
  const ref = doc(f.db, "channels", channelId, "audience", myUid);
  const beat = async () => { try { await setDoc(ref, { at: serverTimestamp() }, { merge: true }); } catch { /* */ } };
  const leave = async () => { try { await deleteDoc(ref); } catch { /* */ } };
  void beat();
  return { beat, leave };
}

// ---------- Señalización WebRTC del directo (Firestore) ----------
// Esquema por espectador: channels/{id}/viewers/{viewerUid}
// { uid, joinedAt, offer?, answer?, hostIce[], viewerIce[] }

export interface HostSignaling {
  getStream: () => MediaStream | null;
  getPC: (uid: string) => RTCPeerConnection | undefined;
  setPC: (uid: string, pc: RTCPeerConnection) => void;
  delPC: (uid: string) => void;
  onCount: () => void;
  maxViewers: number;
}

// El anfitrión observa la colección de espectadores y atiende cada uno
export function watchLiveViewers(channelId: ID, sig: HostSignaling): () => void {
  const f = fb(); if (!f) return () => {};
  const db = f.db;
  const col = collection(db, "channels", channelId, "viewers");
  const processedIce = new Map<string, number>();
  const answered = new Set<string>();

  async function serveViewer(viewerUid: string) {
    const vdoc = doc(db, "channels", channelId, "viewers", viewerUid);
    const stream = sig.getStream();
    if (!stream) return;
    const pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    const offer = await pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    sig.setPC(viewerUid, pc);
    pc.onicecandidate = (e) => {
      if (e.candidate) void updateDoc(vdoc, { hostIce: arrayUnion(e.candidate.toJSON()) }).catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") sig.delPC(viewerUid);
      sig.onCount();
    };
    // Ofrece el video al espectador
    await setDoc(vdoc, {
      uid: viewerUid,
      offer: { type: offer.type, sdp: offer.sdp },
      answer: null,
      hostIce: [],
      viewerIce: [],
      joinedAt: Date.now(),
    }, { merge: true });
  }

  const unsub = onSnapshot(col, (snap) => {
    const docs = snap.docs.map((d) => ({ id: d.id, data: d.data() as any }));
    const waiting = docs.filter((d) => !d.data.offer && !answered.has(d.id));
    for (const w of waiting.slice(0, sig.maxViewers)) {
      answered.add(w.id);
      void serveViewer(w.id);
    }
    for (const d of docs) {
      const pc = sig.getPC(d.id);
      if (!pc) continue;
      // Respuesta del espectador
      if (d.data.answer && pc.remoteDescription?.type !== "answer") {
        void pc.setRemoteDescription(new RTCSessionDescription(d.data.answer)).catch(() => {});
      }
      // Candidatos ICE del espectador
      const ices: any[] = d.data.viewerIce ?? [];
      const done = processedIce.get(d.id) ?? 0;
      for (let i = done; i < ices.length; i++) {
        void pc.addIceCandidate(new RTCIceCandidate(ices[i])).catch(() => {});
      }
      if (ices.length > done) processedIce.set(d.id, ices.length);
    }
    sig.onCount();
  }, () => { /* */ });
  return unsub;
}

// El espectador prepara su documento de señalización (sin oferta previa)
export async function prepareViewerDoc(channelId: ID, myUid: ID, hostUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await setDoc(doc(f.db, "channels", channelId, "viewers", myUid), {
    uid: myUid,
    hostUid,
    offer: null,
    answer: null,
    hostIce: [],
    viewerIce: [],
    joinedAt: Date.now(),
  });
}

// Crea la conexión del espectador (sin pistas: solo recibe)
export function newViewerPC(opts: { iceServers: RTCIceServer[]; onTrack: (stream: MediaStream) => void; onState: (s: string) => void }): RTCPeerConnection {
  const pc = new RTCPeerConnection({ iceServers: opts.iceServers });
  const remote = new MediaStream();
  pc.ontrack = (e) => {
    e.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
    opts.onTrack(remote);
  };
  pc.onconnectionstatechange = () => opts.onState(pc.connectionState);
  return pc;
}

// El espectador observa su documento: oferta entrante + ICE del anfitrión
export function watchViewerDoc(channelId: ID, myUid: ID, pc: RTCPeerConnection): () => void {
  const f = fb(); if (!f) return () => {};
  const vdoc = doc(f.db, "channels", channelId, "viewers", myUid);
  let handledAnswer = false;
  let iceDone = 0;

  const unsub = onSnapshot(vdoc, async (snap) => {
    const d = snap.data() as any;
    if (!d) return;
    if (d.offer && !handledAnswer) {
      handledAnswer = true;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        pc.onicecandidate = (e) => {
          if (e.candidate) void updateDoc(vdoc, { viewerIce: arrayUnion(e.candidate.toJSON()) }).catch(() => {});
        };
        await updateDoc(vdoc, { answer: { type: answer.type, sdp: answer.sdp } });
      } catch { /* reconecta si falla */ }
    }
    const ices: any[] = d.hostIce ?? [];
    for (; iceDone < ices.length; iceDone++) {
      if (pc.remoteDescription) void pc.addIceCandidate(new RTCIceCandidate(ices[iceDone])).catch(() => {});
    }
  }, () => { /* */ });
  return unsub;
}

// Limpia la sala de señalización al terminar el directo
export async function clearLiveViewers(channelId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    const snap = await getDocs(collection(f.db, "channels", channelId, "viewers"));
    const batch = writeBatch(f.db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch { /* */ }
}

// Incrementa/decrementa el contador visible del directo
export async function bumpViewers(channelId: ID, delta: number): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "channels", channelId), { "live.viewers": increment(delta) }); } catch { /* */ }
}

// ============ Pedidos (Hey U! Shop) ============
// Datos públicos de un canal (para saber quién es el vendedor)
export async function getChannelDoc(channelId: ID): Promise<{ name?: string; ownerId?: string; ownerName?: string } | null> {
  const f = fb(); if (!f) return null;
  const snap = await getDoc(doc(f.db, "channels", channelId));
  if (!snap.exists()) return null;
  const d = snap.data() as any;
  return { name: d.name, ownerId: d.ownerId, ownerName: d.ownerName };
}

// Abre (sin crear aún) el chat DM con la cuenta oficial Hey U!
export function dmIdForPlatform(buyerUid: ID): string {
  return dmIdFor(buyerUid, PLATFORM_UID);
}

export async function createOrderCloud(order: Omit<Order, "id">): Promise<{ id: string }> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = await addDoc(collection(f.db, "orders"), { ...order, createdAt: serverTimestamp() });
  const id = ref.id;
  // Texto de detalles de pago construido AQUÍ con el ID real del pedido,
  // para que el comprador vea el folio correcto (antes decía "#PEND").
  const paymentText = paymentInstructionsText(
    { id, total: order.total, productTitle: order.productTitle },
    PLATFORM_PAYMENT,
  );
  // Mensaje de pedido en el chat oficial "Hey U! Oficial" del comprador.
  // Lo crea el propio comprador (las reglas lo permiten) y la UI muestra
  // la tarjeta oficial con los datos vivos del documento `orders`.
  const dm = dmIdFor(order.buyerUid, PLATFORM_UID);
  await addDoc(collection(f.db, "chats", dm, "messages"), {
    from: order.buyerUid,
    kind: "order",
    text: paymentText,
    order: {
      orderId: id, productTitle: order.productTitle, productImage: order.productImage,
      total: order.total, commissionPct: order.commissionPct, status: order.status,
    },
    at: serverTimestamp(),
  });
  await setDoc(doc(f.db, "chats", dm), {
    type: "dm", members: [order.buyerUid, PLATFORM_UID], lastFrom: order.buyerUid,
    lastText: `Pedido #${id.slice(0, 8).toUpperCase()} · ${order.productTitle}`.slice(0, 90),
    lastAt: serverTimestamp(),
  }, { merge: true });
  return { id: ref.id };
}

// Cuenta oficial de Hey U! (mensajes de pago/pedidos). Se crea como
// usuario del sistema desde la consola; si no existe el perfil, los
// mensajes se muestran con nombre "Hey U! Oficial" en la UI.
export const PLATFORM_UID = "heyu-oficial";

// Suscripción a pedidos con respaldo automático: la consulta con orderBy("createdAt")
// exige un índice compuesto en Firestore; si no existe aún, reintentamos con una
// consulta simple (índice automático) y ordenamos en el cliente. Así "Mis pedidos"
// y "Ventas" funcionan desde el primer día, con o sin índice creado.
function subscribeOrdersFiltered(field: "sellerUid" | "buyerUid", uid: ID, cb: (orders: Order[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const mapAndSort = (docs: { id: string; data: () => any }[]) =>
      cb(docs.map((d) => orderFromDoc(d.id, d.data())).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    const q = query(collection(f.db, "orders"), where(field, "==", uid), orderBy("createdAt", "desc"), limit(50));
    let unsub2: (() => void) | null = null;
    const unsub1 = onSnapshot(q,
      (snap) => mapAndSort(snap.docs),
      () => {
        const q2 = query(collection(f.db, "orders"), where(field, "==", uid), limit(50));
        unsub2 = onSnapshot(q2, (snap) => mapAndSort(snap.docs), () => { cb([]); retry(); });
      });
    return () => { unsub1(); if (unsub2) unsub2(); };
  });
}

export function subscribeOrdersForSeller(sellerUid: ID, cb: (orders: Order[]) => void): () => void {
  return subscribeOrdersFiltered("sellerUid", sellerUid, cb);
}

export function subscribeOrdersForBuyer(buyerUid: ID, cb: (orders: Order[]) => void): () => void {
  return subscribeOrdersFiltered("buyerUid", buyerUid, cb);
}

// Estado vivo de un pedido (para la tarjeta oficial en el chat)
export function subscribeOrderDoc(orderId: ID, cb: (order: Order | null) => void): () => void {
  const f = fb(); if (!f) { cb(null); return () => {}; }
  return onSnapshot(doc(f.db, "orders", orderId), (snap) => {
    cb(snap.exists() ? orderFromDoc(snap.id, snap.data()) : null);
  }, () => cb(null));
}

function orderFromDoc(id: string, d: any): Order {
  return {
    id, channelId: d.channelId, channelName: d.channelName, productId: d.productId,
    productTitle: d.productTitle, productImage: d.productImage, qty: d.qty ?? 1,
    unitPrice: d.unitPrice ?? 0, total: d.total ?? 0,
    commissionPct: d.commissionPct ?? 0, commissionAmount: d.commissionAmount ?? 0,
    sellerPayout: d.sellerPayout ?? 0, sellerUid: d.sellerUid, sellerName: d.sellerName,
    sellerLevel: d.sellerLevel, buyerUid: d.buyerUid, status: d.status ?? "pendiente_pago",
    createdAt: tsMillis(d.createdAt), paidAt: tsMillis(d.paidAt) || undefined,
    deliveredAt: tsMillis(d.deliveredAt) || undefined, settledAt: tsMillis(d.settledAt) || undefined,
    paymentRef: d.paymentRef, paymentMethod: d.paymentMethod,
  };
}

export async function updateOrderStatus(orderId: ID, status: OrderStatus, extra?: { paymentRef?: string; paymentMethod?: string }): Promise<void> {
  const f = fb(); if (!f) return;
  const patch: any = { status };
  if (status === "pagado") patch.paidAt = serverTimestamp();
  if (status === "entregado") patch.deliveredAt = serverTimestamp();
  if (status === "liquidado") patch.settledAt = serverTimestamp();
  if (extra?.paymentRef) patch.paymentRef = extra.paymentRef;
  if (extra?.paymentMethod) patch.paymentMethod = extra.paymentMethod;
  try { await updateDoc(doc(f.db, "orders", orderId), patch); } catch { /* */ }
}

// Al liquidar una venta se incrementa el contador del vendedor (sube de nivel)
export async function settleOrder(orderId: ID, sellerUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await updateDoc(doc(f.db, "orders", orderId), { status: "liquidado", settledAt: serverTimestamp() });
    await setDoc(doc(f.db, "users", sellerUid), { salesCount: increment(1), updatedAt: serverTimestamp() }, { merge: true });
  } catch { /* */ }
}

export async function getSalesCount(uid: ID): Promise<number> {
  const f = fb(); if (!f) return 0;
  try {
    const snap = await getDoc(doc(f.db, "users", uid));
    return (snap.data() as any)?.salesCount ?? 0;
  } catch { return 0; }
}

// ============ Consentimientos legales (prueba de aceptación) ============
export async function saveConsents(uid: ID, consents: Record<string, any>): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await setDoc(doc(f.db, "consents", uid), {
      uid, ...consents, updatedAt: serverTimestamp(),
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 220) : "",
    }, { merge: true });
  } catch { /* */ }
}

// ============================================================
// STICKERS Y EMOJIS PROPIOS (creador + tienda de packs)
// Colecciones nuevas:
//   stickerPacks/{packId}     — packs de stickers de los usuarios
//   stickerPurchases/{uid_packId} — compras (desbloqueo de packs)
// Precios permitidos: gratis (0) o de $1.50 a $2.50 MXN.
// ============================================================
export interface StickerPackDoc {
  id: ID;
  ownerId: ID;
  ownerName?: string;
  name: string;
  items: { id: string; kind: "emoji" | "image" | "text"; emoji?: string; media?: string; bg?: string; label?: string }[];
  price: number;          // 0 = gratis; 1.50–2.50 si es de pago
  published: boolean;     // visible en la tienda
  sales: number;
  createdAt: number;
}

export interface StickerPurchaseDoc {
  id: ID;                 // "{uid}_{packId}"
  packId: ID;
  packName: string;
  packPrice: number;
  uid: ID;                // comprador
  buyerName?: string;
  ownerId: ID;            // vendedor
  ownerName?: string;
  price: number;
  status: "pendiente_pago" | "pagado";
  createdAt: number;
  paidAt?: number;
}

export const STICKER_PRICE_MIN = 1.5;
export const STICKER_PRICE_MAX = 2.5;

export function validStickerPrice(p: number): boolean {
  return p === 0 || (p >= STICKER_PRICE_MIN && p <= STICKER_PRICE_MAX);
}

// Todos los packs (la tienda filtra "published" en el cliente para no
// exigir índices compuestos; los packs no publicados no son sensibles)
export function subscribeStickerPacks(cb: (packs: StickerPackDoc[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    // Orden por "updatedAt": TODOS los packs lo escriben (crear y editar),
    // así un pack nunca queda invisible por falta de un campo en la consulta.
    const q = query(collection(f.db, "stickerPacks"), orderBy("updatedAt", "desc"), limit(120));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => {
        const x = d.data() as any;
        return {
          id: d.id, ownerId: x.ownerId ?? "", ownerName: x.ownerName ?? "",
          name: x.name ?? "Pack", items: Array.isArray(x.items) ? x.items.slice(0, 40) : [],
          price: Number(x.price) || 0, published: !!x.published, sales: Number(x.sales) || 0,
          createdAt: tsMillis(x.createdAt),
        };
      }));
    }, (e) => { logError("snapshot", "stickerPacks", e?.message); cb([]); retry(); });
  });
}

export async function saveStickerPack(pack: Omit<StickerPackDoc, "id" | "createdAt" | "sales">, packId?: ID): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  if (!validStickerPrice(pack.price)) throw new Error("Precio no válido: usa $1.50 a $2.50 MXN, o gratis");
  const ref = packId ? doc(f.db, "stickerPacks", packId) : doc(collection(f.db, "stickerPacks"));
  await setDoc(ref, {
    ownerId: pack.ownerId,
    ownerName: pack.ownerName ?? "",
    name: pack.name.slice(0, 40),
    items: pack.items.slice(0, 30),
    price: pack.price,
    published: !!pack.published,
    updatedAt: serverTimestamp(),
    // Fecha de creación SOLO al crear (en edición el merge conserva la original).
    ...(packId ? {} : { createdAt: serverTimestamp() }),
  }, { merge: true });
  return ref.id;
}

export async function deleteStickerPack(packId: ID, mediaUrls: string[]): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "stickerPacks", packId)); } catch { /* */ }
  if (mediaUrls.length) {
    const { deleteMedia } = await import("./storage");
    for (const m of mediaUrls) void deleteMedia(m);
  }
}

// Compras del usuario (mis packs adquiridos)
export function subscribeMyStickerPurchases(uid: ID, cb: (purchases: StickerPurchaseDoc[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "stickerPurchases"), where("uid", "==", uid), limit(60));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => {
        const x = d.data() as any;
        return {
          id: d.id, packId: x.packId, packName: x.packName ?? "", packPrice: x.packPrice ?? 0,
          uid: x.uid, buyerName: x.buyerName, ownerId: x.ownerId, ownerName: x.ownerName,
          price: x.price ?? 0, status: x.status ?? "pendiente_pago",
          createdAt: tsMillis(x.createdAt), paidAt: tsMillis(x.paidAt) || undefined,
        };
      }));
    }, (e) => { logError("snapshot", "stickerPurchases", e?.message); cb([]); retry(); });
  });
}

// Ventas de un creador (para confirmar pagos recibidos)
export function subscribeStickerSales(ownerUid: ID, cb: (purchases: StickerPurchaseDoc[]) => void): () => void {
  return resilientSubscribe((retry) => {
    const f = fb(); if (!f) { cb([]); return () => {}; }
    const q = query(collection(f.db, "stickerPurchases"), where("ownerId", "==", ownerUid), limit(60));
    return onSnapshot(q, (snap) => {
      cb(snap.docs.map((d) => {
        const x = d.data() as any;
        return {
          id: d.id, packId: x.packId, packName: x.packName ?? "", packPrice: x.packPrice ?? 0,
          uid: x.uid, buyerName: x.buyerName, ownerId: x.ownerId, ownerName: x.ownerName,
          price: x.price ?? 0, status: x.status ?? "pendiente_pago",
          createdAt: tsMillis(x.createdAt), paidAt: tsMillis(x.paidAt) || undefined,
        };
      }));
    }, (e) => { logError("snapshot", "stickerSales", e?.message); cb([]); retry(); });
  });
}

// Compra: crea la solicitud y, si es de pago, manda los detalles al chat oficial
export async function purchaseStickerPack(pack: StickerPackDoc, myUid: ID, buyerName?: string): Promise<{ status: "pagado" | "pendiente_pago" }> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const pid = `${myUid}_${pack.id}`;
  const free = pack.price <= 0;
  await setDoc(doc(f.db, "stickerPurchases", pid), {
    packId: pack.id,
    packName: pack.name,
    packPrice: pack.price,
    uid: myUid,
    buyerName: buyerName ?? "",
    ownerId: pack.ownerId,
    ownerName: pack.ownerName ?? "",
    price: pack.price,
    status: free ? "pagado" : "pendiente_pago",
    createdAt: serverTimestamp(),
    ...(free ? { paidAt: serverTimestamp() } : {}),
  }, { merge: true });
  if (!free) {
    const paymentText = paymentInstructionsText(
      { id: pid, total: pack.price, productTitle: `Pack de stickers: ${pack.name}` },
      PLATFORM_PAYMENT,
    );
    const dm = dmIdFor(myUid, PLATFORM_UID);
    await addDoc(collection(f.db, "chats", dm, "messages"), {
      from: myUid, kind: "text", text: paymentText, at: serverTimestamp(),
    });
    await setDoc(doc(f.db, "chats", dm), {
      type: "dm", members: [myUid, PLATFORM_UID], lastFrom: myUid,
      lastText: `Pago de stickers: ${pack.name}`.slice(0, 90),
      lastAt: serverTimestamp(),
    }, { merge: true });
  }
  return { status: free ? "pagado" : "pendiente_pago" };
}

// El creador confirma que recibió el pago → el pack se desbloquea al comprador
export async function confirmStickerPurchase(purchase: StickerPurchaseDoc): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await updateDoc(doc(f.db, "stickerPurchases", purchase.id), { status: "pagado", paidAt: serverTimestamp() });
    await bumpPackSales(purchase.packId);
    // Venta completada del creador (sube su nivel de vendedor también)
    if (purchase.ownerId) {
      await setDoc(doc(f.db, "users", purchase.ownerId), { salesCount: increment(1), updatedAt: serverTimestamp() }, { merge: true });
    }
  } catch { /* */ }
}

// El comprador cancela una compra pendiente
export async function cancelStickerPurchase(purchaseId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "stickerPurchases", purchaseId)); } catch { /* */ }
}

// Incrementa el contador de ventas de un pack (tras confirmar pago)
export async function bumpPackSales(packId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "stickerPacks", packId), { sales: increment(1) }); } catch { /* */ }
}
