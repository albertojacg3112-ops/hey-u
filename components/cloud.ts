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
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPhoneNumber,
  signOut, getAuth, type Auth, type ConfirmationResult,
} from "firebase/auth";
import {
  addDoc, arrayRemove, arrayUnion, collection, collectionGroup, connectFirestoreEmulator, deleteDoc, deleteField, doc,
  getDoc, getDocs, getCountFromServer, getFirestore, increment, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch,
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
    matchPhoneContacts, sendMessageCloud, currentAuthUid, claimMyGifts,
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

export async function sendMyVerificationEmail(): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const user = f.auth.currentUser;
  if (!user) throw new Error("Sin sesión");
  await sendEmailVerification(user);
}

export async function myEmailVerified(): Promise<boolean> {
  const f = fb(); if (!f) return false;
  try { await f.auth.currentUser?.reload(); } catch { /* */ }
  return !!f.auth.currentUser?.emailVerified;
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
  // Administrador de la red: solo si el correo está en ADMIN_EMAILS
  // y está VERIFICADO (así nadie puede robar el panel con un correo ajeno)
  if (profile.email && isEmailAdmin(profile.email)) {
    try {
      const user = f.auth.currentUser;
      if (user?.email === profile.email && user.emailVerified) data.role = "admin";
    } catch { /* */ }
  }
  if (!exists) {
    data.createdAt = serverTimestamp();
    data.lastSeen = serverTimestamp();
    data.goldCoins = 0;                // monedas COMPRADAS con dinero (empieza en 0)
    data.goldCoinsGifted = 100;        // monedas REGALADAS por la app (bienvenida, no retirables)
    data.ravenFreeUsed = 0;            // imágenes de Flux Studio gratis usadas
    data.shaamFreeUsed = 0;            // creaciones gratis de ShaamView usadas HOY (3 cada día)
    data.shaamFreeDay = "";            // día al que pertenece el contador (se reinicia cada día)
    data.giftsSentCoins = 0;
    data.giftsReceivedCoins = 0;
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

export async function sendMessageCloud(chat: Chat, myUid: ID, msg: Partial<Message>, temporaryMsgs: string, promo?: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const members = [myUid, ...chat.members];
  const lastLabel = msg.text
    ?? (msg.kind === "image" ? "Foto" : msg.kind === "video" ? "Video" : msg.kind === "audio" ? "Nota de voz"
      : msg.kind === "file" ? `Archivo: ${msg.file?.name ?? ""}` : msg.kind === "order" ? "Pedido Hey U! Shop" : "Mensaje");
  const chatData: any = {
    type: chat.type,
    members,
    name: chat.name ?? null,
    lastFrom: myUid,
    lastText: lastLabel.slice(0, 90),
    lastAt: serverTimestamp(),
  };
  if (promo) chatData.promo = true;
  await setDoc(doc(f.db, "chats", chat.id), chatData, { merge: true });
  const ttl = TTL_HOURS[temporaryMsgs] ?? 0;
  const at = new Date();
  const data: any = { from: myUid, kind: msg.kind ?? "text", at };
  if (promo) data.promo = true;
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

export async function publishPostCloud(myUid: ID, name: string, grad: [string, string], text: string, media?: string, mediaKind?: "image" | "video", promo?: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const data: any = { uid: myUid, name, grad, text, at: serverTimestamp(), likes: [], commentsCount: 0 };
  if (media) { data.media = media; data.mediaKind = mediaKind ?? "image"; }
  if (promo) data.promo = true; // publicado por el dueño actuando como usuario de promoción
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

export async function addCommentCloud(postId: ID, myUid: ID, name: string, grad: [string, string], text: string, promo?: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const data: any = { uid: myUid, name, grad, text, at: serverTimestamp() };
  if (promo) data.promo = true;
  await addDoc(collection(f.db, "posts", postId, "comments"), data);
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

export async function addStoryCloud(myUid: ID, name: string, grad: [string, string], item: { kind: "text" | "image" | "video"; src?: string; text?: string; bg?: string }, promo?: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const at = new Date();
  const data: any = { uid: myUid, name, grad, kind: item.kind, at, expiresAt: new Date(at.getTime() + 86_400_000), seenBy: [] };
  if (item.text) data.text = item.text;
  if (item.bg) data.bg = item.bg;
  if (item.src) data.media = item.src;
  if (promo) data.promo = true;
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
    likes: d.live.likes ?? 0,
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

export async function createChannelCloud(myUid: ID, name: string, bio: string, grad: [string, string], ownerName: string, promo?: boolean): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const data: any = {
    name, bio, grad, ownerId: myUid, ownerName,
    members: [myUid], membersCount: 1, createdAt: serverTimestamp(),
  };
  if (promo) data.promo = true;
  const ref = await addDoc(collection(f.db, "channels"), data);
  return ref.id;
}

export async function toggleJoinChannelCloud(channelId: ID, myUid: ID, join: boolean): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId), {
    members: join ? arrayUnion(myUid) : arrayRemove(myUid),
    membersCount: increment(join ? 1 : -1),
  });
}

// Elimina un canal POR COMPLETO (solo el dueño puede; Firestore lo valida):
// primero sus publicaciones (con la foto/video/archivo del almacenamiento),
// luego los productos del catálogo (con su foto) y al final el canal.
export async function deleteChannelCloud(channelId: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const { deleteMedia } = await import("./storage");
  try {
    const ms = await getDocs(query(collection(f.db, "channels", channelId, "messages"), limit(300)));
    for (const d of ms.docs) {
      const media = d.data()?.media as string | undefined;
      if (media) void deleteMedia(media);
      try { await deleteDoc(d.ref); } catch { /* seguimos con el resto */ }
    }
  } catch { /* mejor esfuerzo */ }
  try {
    const ps = await getDocs(query(collection(f.db, "channels", channelId, "products"), limit(150)));
    for (const d of ps.docs) {
      const img = d.data()?.image as string | undefined;
      if (img) void deleteMedia(img);
      try { await deleteDoc(d.ref); } catch { /* */ }
    }
  } catch { /* mejor esfuerzo */ }
  await deleteDoc(doc(f.db, "channels", channelId));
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

export async function postToChannelCloud(channelId: ID, myUid: ID, name: string, grad: [string, string], data: ChannelPostData, promo?: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const payload: any = { uid: myUid, name, grad, text: data.text, kind: data.kind ?? "text", at: serverTimestamp() };
  if (data.media) payload.media = data.media;
  if (data.file) payload.file = data.file;
  if (data.link) payload.link = data.link;
  if (data.productId) payload.productId = data.productId;
  if (promo) payload.promo = true;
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
      startedAt: serverTimestamp(), viewers: 0, likes: 0, featuredProductId: featuredProductId ?? null,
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

// Lista en vivo de quién está viendo el directo (para las ventanitas)
export function subscribeLiveAudience(channelId: ID, cb: (uids: string[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "channels", channelId, "audience"), (snap) => {
    cb(snap.docs.map((d) => d.id));
  }, () => cb([]));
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
  getExtraTracks?: () => MediaStreamTrack[];   // cámara/voz del invitado en ventanita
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
    // Si hay invitado en ventanita, los espectadores nuevos TAMBIÉN lo reciben
    (sig.getExtraTracks?.() ?? []).forEach((t) => {
      try { pc.addTrack(t, new MediaStream([t])); } catch { /* */ }
    });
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
      // Respuesta del espectador (compara el SDP para permitir RE-NEGOCIAR
      // sin romper la conexión, p. ej. cuando entra un invitado a ventanita)
      const ansSdp: string | null = d.data.answer?.sdp ?? null;
      if (ansSdp && (pc.remoteDescription?.sdp ?? null) !== ansSdp) {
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

// El espectador observa su documento: oferta entrante + ICE del anfitrión.
// Soporta RE-NEGOCIACIÓN: si el anfitrión envía una oferta NUEVA (p. ej.
// porque entró un invitado a ventanita y se reenvía su cámara/voz), se
// aplica sobre la misma conexión sin cortar el video.
export function watchViewerDoc(channelId: ID, myUid: ID, pc: RTCPeerConnection): () => void {
  const f = fb(); if (!f) return () => {};
  const vdoc = doc(f.db, "channels", channelId, "viewers", myUid);
  let appliedOfferSdp: string | null = null;
  let applied = false;
  let iceDone = 0;

  const unsub = onSnapshot(vdoc, async (snap) => {
    const d = snap.data() as any;
    if (!d) return;
    if (d.offer && d.offer.sdp !== appliedOfferSdp && pc.signalingState === "stable") {
      try {
        appliedOfferSdp = d.offer.sdp;
        await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (!applied) {
          applied = true;
          pc.onicecandidate = (e) => {
            if (e.candidate) void updateDoc(vdoc, { viewerIce: arrayUnion(e.candidate.toJSON()) }).catch(() => {});
          };
        }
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

// Re-negocia la conexión con un espectador: agrega o quita las pistas
// de un invitado en ventanita y manda una oferta nueva (los espectadores
// ya conectados NO se cortan; simplemente reciben el video extra).
export async function renegotiateViewer(channelId: ID, viewerUid: ID, pc: RTCPeerConnection, opts?: { addTracks?: MediaStreamTrack[]; removeTrackIds?: string[] }): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    for (const t of opts?.addTracks ?? []) {
      try { pc.addTrack(t, new MediaStream([t])); } catch { /* ya estaba */ }
    }
    if (opts?.removeTrackIds?.length) {
      for (const s of pc.getSenders()) {
        if (s.track && opts.removeTrackIds.includes(s.track.id)) { try { pc.removeTrack(s); } catch { /* */ } }
      }
    }
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await updateDoc(doc(f.db, "channels", channelId, "viewers", viewerUid), {
      offer: { type: offer.type, sdp: offer.sdp },
    }).catch(() => {});
  } catch { /* si falla, la conexión sigue como estaba */ }
}

// ---------- Señalización de la VENTANITA ----------
// El anfitrión observa el slot del invitado: aplica su oferta y contesta.
export function watchGuestSlotForHost(channelId: ID, slotId: ID, pc: RTCPeerConnection): () => void {
  const f = fb(); if (!f) return () => {};
  const sdoc = doc(f.db, "channels", channelId, "guestSlots", slotId);
  let appliedOfferSdp: string | null = null;
  let applied = false;
  let iceDone = 0;
  return onSnapshot(sdoc, async (snap) => {
    const d = snap.data() as any;
    if (!d) return;
    if (d.guestOffer?.sdp && d.guestOffer.sdp !== appliedOfferSdp && !pc.remoteDescription) {
      try {
        appliedOfferSdp = d.guestOffer.sdp;
        await pc.setRemoteDescription(new RTCSessionDescription(d.guestOffer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (!applied) {
          applied = true;
          pc.onicecandidate = (e) => { if (e.candidate) void pushHostIce(channelId, slotId, e.candidate.toJSON()); };
        }
        await writeHostAnswer(channelId, slotId, { type: (answer.type as SdpKind), sdp: (answer.sdp as string) });
      } catch { /* */ }
    }
    const ices: any[] = d.guestIce ?? [];
    for (; iceDone < ices.length; iceDone++) {
      if (pc.remoteDescription) void pc.addIceCandidate(new RTCIceCandidate(ices[iceDone])).catch(() => {});
    }
  }, () => { /* */ });
}

// El invitado observa su slot: aplica la respuesta del anfitrión y su ICE.
export function watchGuestSlotForGuest(channelId: ID, slotId: ID, pc: RTCPeerConnection): () => void {
  const f = fb(); if (!f) return () => {};
  const sdoc = doc(f.db, "channels", channelId, "guestSlots", slotId);
  let appliedAnswerSdp: string | null = null;
  let iceDone = 0;
  return onSnapshot(sdoc, async (snap) => {
    const d = snap.data() as any;
    if (!d) return;
    if (d.hostAnswer?.sdp && d.hostAnswer.sdp !== appliedAnswerSdp) {
      appliedAnswerSdp = d.hostAnswer.sdp;
      void pc.setRemoteDescription(new RTCSessionDescription(d.hostAnswer)).catch(() => {});
    }
    const ices: any[] = d.hostIce ?? [];
    for (; iceDone < ices.length; iceDone++) {
      if (pc.remoteDescription) void pc.addIceCandidate(new RTCIceCandidate(ices[iceDone])).catch(() => {});
    }
  }, () => { /* */ });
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

// ============================================================
// ADMIN DE LA RED · GOLD COINS · REGALOS · MÚSICA · ANUNCIOOS
// heyu.redsocial@gmail.com es el administrador y dueño.
// ============================================================
import { ADMIN_EMAILS } from "./firebase-config";

export const DONOR_COINS_PER_LEVEL = 100;   // 100 coins regalados = 1 nivel
export const HOST_SHARE_PCT = 0.5;          // el creador de live recibe el 50% de cada regalo
                                            // (el otro 50% sostiene la plataforma Hey U!)

export interface GiftItem {
  id: ID; name: string; emoji: string; priceCoins: number; active?: boolean;
  free?: boolean;             // sticker gratis (no cuesta coins)
  animation?: string;         // animación del regalo en el directo: rain | explode | fireworks | coins | rocket | giant | hearts | none | auto
  color?: string;             // color base de la animación (hex)
}
export interface MyGoldInfo {
  goldCoins: number;        // monedas COMPRADAS con dinero real
  goldCoinsGifted: number;  // monedas REGALADAS por la app (no retirables, solo uso interno)
  giftsSentCoins: number;   // total regalado (nivel de donador)
  giftsReceivedCoins: number; // ganancias retirables (solo de regalos pagados con monedas compradas)
  role?: string;
  banned?: boolean;         // cuenta suspendida por el administrador
  shaamAccess?: boolean;    // acceso VIP a ShaamView (uso sin límite ni pago)
}
export interface WithdrawalDoc {
  id: ID; uid: ID; name?: string; usd: number; coins: number;
  status: "pendiente" | "pagado" | "rechazado"; note?: string; createdAt: number;
}
export interface MusicTrack { id: ID; title: string; artist: string; url: string; free: boolean; createdAt: number }
// Ubicaciones donde puede aparecer un anuncio (el dueño elige al crearlo)
export type AdPlacement = "todo" | "blynk" | "wyless" | "zyless" | "shaamview";
export const AD_PLACEMENTS: { id: AdPlacement; label: string }[] = [
  { id: "todo", label: "Todas las secciones" },
  { id: "blynk", label: "Blynk" },
  { id: "wyless", label: "Wyless" },
  { id: "zyless", label: "Zyless" },
  { id: "shaamview", label: "ShaamView" },
];
export interface AdDoc { id: ID; brand: string; title: string; body: string; cta: string; image?: string; url?: string; color?: string; active: boolean; placement?: AdPlacement; createdAt: number }

// Filtra los anuncios activos por sección (los viejos sin ubicación = todas)
export function adsFor(list: AdDoc[], place: AdPlacement): AdDoc[] {
  return list.filter((a) => !a.placement || a.placement === "todo" || a.placement === place);
}
export interface StickerDraft {
  id: ID; uid: ID; name: string; prompt: string; emoji: string; color: string;
  priceCoins: number; status: "pendiente" | "aprobado" | "rechazado"; createdAt: number;
}
export interface AdminUserRow {
  uid: ID; name?: string; email?: string; phone?: string; role?: string;
  grad?: [string, string];
  goldCoins?: number; goldCoinsGifted?: number; giftsReceivedCoins?: number; giftsSentCoins?: number;
  platformShareCoins?: number;
  banned?: boolean;
  shaamAccess?: boolean;
  promo?: boolean;          // usuario de promoción creado por el dueño
  createdAt?: number; lastSeen?: number;
}

// ============================================================
// USUARIOS DE PROMOCIÓN · perfiles que crea el dueño desde su
// panel para llenar la app de contenido de muestra con nombres
// reales (publicaciones, canales, animes, historias...). Todo lo
// que se publica actuando como uno de ellos queda en la nube
// como una publicación normal de ese usuario, sin etiqueta de
// prueba, y se puede borrar desde el panel cuando lleguen los
// usuarios reales.
// ============================================================
export async function adminCreatePromoUser(adminUid: ID, p: {
  name: string; handle: string; bio?: string; grad: [string, string];
}): Promise<string> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const uid = "promo_" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  await setDoc(doc(f.db, "users", uid), {
    uid, name: p.name.slice(0, 40), handle: p.handle.slice(0, 20), grad: p.grad,
    bio: (p.bio || "Creador de la comunidad Hey U!").slice(0, 160),
    promo: true,
    inviteCode: genInviteCode(),
    createdAt: serverTimestamp(), lastSeen: serverTimestamp(), updatedAt: serverTimestamp(),
    goldCoins: 0, goldCoinsGifted: 100,
    ravenFreeUsed: 0, shaamFreeUsed: 0, shaamFreeDay: "",
    giftsSentCoins: 0, giftsReceivedCoins: 0,
  });
  await setDoc(doc(f.db, "invites", "PROMO-" + uid.toUpperCase()), { uid, at: serverTimestamp() }, { merge: true });
  await linkFriends(adminUid, uid); // aparece en los contactos del dueño
  return uid;
}

// Lista en vivo de los usuarios de promoción
export function subscribePromoUsers(cb: (rows: AdminUserRow[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) => onSnapshot(
    query(collection(f.db, "users"), where("promo", "==", true)),
    (snap) => cb(snap.docs.map((d) => {
      const v: any = d.data();
      return { uid: d.id, name: v.name, grad: v.grad ?? ["#8b5cf6", "#ec4899"], promo: true, createdAt: tsMillis(v.createdAt) } as AdminUserRow;
    })),
    () => retry(),
  ));
}

// Borra TODO el contenido publicado por un usuario (publicaciones,
// historias, animes de ShaamView y packs de stickers). Útil al
// retirar a un usuario de promoción cuando llegan usuarios reales.
export async function adminDeleteUserContent(uid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  try {
    const ps = await getDocs(query(collection(f.db, "posts"), where("uid", "==", uid), limit(200)));
    for (const d of ps.docs) {
      const cs = await getDocs(collection(f.db, "posts", d.id, "comments"));
      for (const c of cs.docs.slice(0, 100)) { try { await deleteDoc(c.ref); } catch { /* */ } }
      try { await deleteDoc(d.ref); } catch { /* */ }
    }
  } catch { /* */ }
  try {
    const ss = await getDocs(query(collection(f.db, "stories"), where("uid", "==", uid), limit(200)));
    for (const d of ss.docs) { try { await deleteDoc(d.ref); } catch { /* */ } }
  } catch { /* */ }
  try {
    const sh = await getDocs(query(collection(f.db, "shaamStories"), where("uid", "==", uid), limit(200)));
    for (const d of sh.docs) { try { await deleteDoc(d.ref); } catch { /* */ } }
  } catch { /* */ }
  try {
    const sp = await getDocs(query(collection(f.db, "stickerPacks"), where("ownerId", "==", uid), limit(100)));
    for (const d of sp.docs) { try { await deleteDoc(d.ref); } catch { /* */ } }
  } catch { /* */ }
}

export function isEmailAdmin(email?: string | null): boolean {
  return !!email && ADMIN_EMAILS.map((e) => e.toLowerCase()).includes(email.toLowerCase());
}

// ---------- Perfil propio con datos de oro (tiempo real) ----------
export function subscribeMyProfile(uid: ID, cb: (g: MyGoldInfo) => void): () => void {
  const f = fb(); if (!f) { cb({ goldCoins: 0, goldCoinsGifted: 0, giftsSentCoins: 0, giftsReceivedCoins: 0 }); return () => {}; }
  return resilientSubscribe((retry) =>
    onSnapshot(doc(f.db, "users", uid), (snap) => {
      const d: any = snap.data() || {};
      cb({
        goldCoins: d.goldCoins ?? 0,
        goldCoinsGifted: d.goldCoinsGifted ?? 0,
        giftsSentCoins: d.giftsSentCoins ?? 0,
        giftsReceivedCoins: d.giftsReceivedCoins ?? 0,
        role: d.role,
        banned: !!d.banned,
        shaamAccess: !!d.shaamAccess,
      });
    }, () => retry())
  );
}

// ---------- Gastar monedas (bolsas: regaladas primero, compradas después) ----------
// Regla de la casa: las monedas que Hey U! REGALA no se pueden convertir en
// dinero real; por eso al gastar salen primero de esa bolsa y las COMPRADAS
// se quedan para regalos cuyo valor sí puede llegar al creador como ganancia.
export async function spendCoinsCloud(meUid: ID, amount: number): Promise<{ giftedUsed: number; purchasedUsed: number }> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const snap = await getDoc(doc(f.db, "users", meUid));
  const d: any = snap.data() || {};
  const gifted = Math.max(0, d.goldCoinsGifted ?? 0);
  const purchased = Math.max(0, d.goldCoins ?? 0);
  if (gifted + purchased < amount) throw new Error("Monedas insuficientes");
  const giftedUsed = Math.min(gifted, amount);
  const purchasedUsed = amount - giftedUsed;
  await updateDoc(doc(f.db, "users", meUid), {
    goldCoinsGifted: increment(-giftedUsed),
    goldCoins: increment(-purchasedUsed),
  });
  return { giftedUsed, purchasedUsed };
}

// ---------- Catálogo de regalos (el admin manda) ----------
export function subscribeGiftCatalog(cb: (gifts: GiftItem[] | null) => void): () => void {
  const f = fb(); if (!f) { cb(null); return () => {}; }
  return onSnapshot(collection(f.db, "giftCatalog"), (snap) => {
    const list = snap.docs.map((d) => ({ ...(d.data() as GiftItem), id: d.id })).filter((g) => g.active !== false);
    cb(list);
  }, () => cb(null));
}

// ---------- Enviar un regalo en un directo ----------
// El donador gasta de SU saldo (su documento) y deja el registro en
// goldLedger. El valor del regalo se reparte 50/50:
//   • coins     = lo que recibe el creador (50%)
//   • platformCoins = lo que gana Hey U! (50%)
// También deja un "evento de regalo" en el canal para que TODOS los
// espectadores vean la animación en pantalla y sube el contador de fan.
export async function sendGiftCloud(channelId: ID | null, toUid: ID, gift: GiftItem): Promise<void> {
  const f = fb(); const me = currentAuthUid();
  if (!f || !me) throw new Error("Sin sesión");
  const price = Math.max(0, Math.round(gift.priceCoins || 0));
  const hostCoins = Math.floor(price * HOST_SHARE_PCT);      // 50% del creador
  const platformCoins = price - hostCoins;                   // 50% de Hey U!
  let originGifted = 0;                                      // cuánto salió de la bolsa regalada
  if (price > 0) {
    const spent = await spendCoinsCloud(me, price);
    originGifted = spent.giftedUsed;
    await updateDoc(doc(f.db, "users", me), { giftsSentCoins: increment(price) });
  }
  // Parte del 50% del creador que NO es retirable (el fan pagó con monedas
  // regaladas por la app): se le acredita como monedas de uso interno.
  const hostCoinsGifted = price > 0 ? Math.round(hostCoins * (originGifted / price)) : 0;
  await addDoc(collection(f.db, "goldLedger"), {
    fromUid: me, toUid, giftId: gift.id, giftName: gift.name,
    emoji: gift.emoji ?? "🎁", coins: hostCoins, grossCoins: price, platformCoins,
    originGifted, coinsGifted: hostCoinsGifted,
    channelId: channelId ?? "",
    claimed: false, createdAt: serverTimestamp(),
  });
  if (channelId) {
    // Evento visible para todos los espectadores (dispara la animación)
    await addDoc(collection(f.db, "channels", channelId, "giftEvents"), {
      fromUid: me, toUid, giftName: gift.name, emoji: gift.emoji ?? "🎁",
      coins: price, animation: gift.animation ?? "auto", color: gift.color ?? "#f59e0b",
      createdAt: serverTimestamp(),
    }).catch(() => {});
    // Contador de fan: cuánto le has regalado a ESTE creador
    await setDoc(doc(f.db, "channels", channelId, "fans", me), {
      coins: increment(price), name: gift.name, updatedAt: serverTimestamp(),
    }, { merge: true }).catch(() => {});
  }
}

// Registros de coins que me regalaron y aún no reclamo
export function subscribePendingGifts(myUid: ID, cb: (n: number, coins: number) => void): () => void {
  const f = fb(); if (!f) { cb(0, 0); return () => {}; }
  return onSnapshot(query(collection(f.db, "goldLedger"), where("toUid", "==", myUid), where("claimed", "==", false)), (snap) => {
    let coins = 0;
    snap.forEach((d) => { coins += (d.data() as any).coins || 0; });
    cb(snap.size, coins);
  }, () => cb(0, 0));
}

// El creador reclama sus coins pendientes (los pasa a ganancias).
// Solo recibe SU 50%; el otro 50% queda contado para la plataforma.
export async function claimMyGifts(myUid: ID): Promise<number> {
  const f = fb(); if (!f) return 0;
  const q = await getDocs(query(collection(f.db, "goldLedger"), where("toUid", "==", myUid), where("claimed", "==", false)));
  let total = 0;        // 50% del creador (bruto)
  let totalGifted = 0;  // parte NO retirable (el fan pagó con monedas regaladas)
  let platform = 0;
  for (const d of q.docs) {
    const v: any = d.data();
    total += v.coins || 0;
    totalGifted += Math.min(v.coins || 0, Math.max(0, v.coinsGifted ?? 0));
    // Compatibilidad con registros viejos (sin reparto): todo era del creador
    platform += Math.max(0, (v.grossCoins ?? 0) - (v.coins ?? 0));
    await updateDoc(doc(f.db, "goldLedger", d.id), { claimed: true, claimedAt: serverTimestamp() });
  }
  if (total > 0 || platform > 0) {
    await updateDoc(doc(f.db, "users", myUid), {
      // Solo la parte pagada con monedas COMPRADAS se convierte en ganancia retirable;
      // la parte regalada por la app vuelve como monedas de uso interno.
      giftsReceivedCoins: increment(total - totalGifted),
      goldCoinsGifted: increment(totalGifted),
      platformShareCoins: increment(platform),
    });
  }
  return total;
}

// ============ SEGUIR CREADORES (desde el directo o el perfil) ============
// Colección follows/{seguidorUid}_{creadorUid}
export function followDocId(followerUid: ID, creatorUid: ID): string {
  return `${followerUid}_${creatorUid}`;
}

export async function followUserCloud(creatorUid: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  if (creatorUid === myUid) return;
  await setDoc(doc(f.db, "follows", followDocId(myUid, creatorUid)), {
    followerUid: myUid, creatorUid, createdAt: serverTimestamp(),
  });
}

export async function unfollowUserCloud(creatorUid: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "follows", followDocId(myUid, creatorUid))).catch(() => {});
}

export function subscribeIsFollowing(creatorUid: ID | null, myUid: ID | null, cb: (following: boolean) => void): () => void {
  const f = fb();
  if (!f || !creatorUid || !myUid) { cb(false); return () => {}; }
  return onSnapshot(doc(f.db, "follows", followDocId(myUid, creatorUid)), (snap) => cb(snap.exists()), () => cb(false));
}

// ============================================================
// DESCUBRIR · GENTE CERCA (tarjetas y coincidencias recíprocas)
// hearts/{miUid_suUid} = { fromUid, toUid, kind: "like"|"pass",
//                          mutual, fromName, fromPhoto, fromGrad,
//                          createdAt, updatedAt }
// Cuando los DOS dan like → mutual=true y linkFriends los conecta
// como contactos, así aparecen en sus chats al instante.
// ============================================================
export interface DiscoverProfile { uid: ID; name: string; photo?: string; grad: [string, string]; bio?: string; }
export interface HeartCard { uid: ID; name: string; photo?: string; grad?: [string, string]; bio?: string; mutual: boolean; }

function heartDocId(fromUid: ID, toUid: ID): string {
  return `${fromUid}_${toUid}`;
}

// Aparecer / desaparecer en Flint (tarjeta propia)
export async function setDiscoverOn(myUid: ID, on: boolean): Promise<void> {
  const f = fb(); if (!f || !myUid) return;
  await setDoc(doc(f.db, "users", myUid), { discoverOn: on, updatedAt: serverTimestamp() }, { merge: true });
}

export function subscribeDiscoverState(myUid: ID | null, cb: (on: boolean) => void): () => void {
  const f = fb(); if (!f || !myUid) { cb(false); return () => {}; }
  return onSnapshot(doc(f.db, "users", myUid), (snap) => cb(!!(snap.data() as any)?.discoverOn), () => cb(false));
}

// Candidatos: usuarios que tienen "Aparecer en Flint" activado
export function subscribeDiscoverCandidates(myUid: ID, cb: (list: DiscoverProfile[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "users"), where("discoverOn", "==", true), limit(60)), (snap) => {
    const list: DiscoverProfile[] = [];
    snap.forEach((d) => {
      const v = d.data() as any;
      if (d.id === myUid) return;
      list.push({ uid: d.id, name: v?.name || "Usuario", photo: v?.photo ?? undefined, grad: v?.grad ?? ["#8b5cf6", "#22d3ee"], bio: v?.bio ?? "" });
    });
    cb(list);
  }, () => cb([]));
}

// Da like: devuelve true si es RECÍPROCO (¡coincidencia!). En ese caso
// conecta a ambos como contactos (linkFriends) y marca mutual en los dos lados.
export async function likeUserCloud(myUid: ID, targetUid: ID, me: { name: string; photo?: string; grad?: [string, string] }): Promise<boolean> {
  const f = fb(); if (!f || !myUid || !targetUid || targetUid === myUid) return false;
  const theirs = await getDoc(doc(f.db, "hearts", heartDocId(targetUid, myUid)));
  const theyLikedMe = theirs.exists() && (theirs.data() as any)?.kind === "like";
  await setDoc(doc(f.db, "hearts", heartDocId(myUid, targetUid)), {
    fromUid: myUid, toUid: targetUid, kind: "like",
    fromName: me.name || "Usuario", fromPhoto: me.photo ?? null, fromGrad: me.grad ?? null,
    mutual: theyLikedMe, createdAt: serverTimestamp(),
  }, { merge: true });
  if (theyLikedMe) {
    // Su corazón (documento suyo): solo puedo marcar mutual, permitido por reglas
    await updateDoc(doc(f.db, "hearts", heartDocId(targetUid, myUid)), { mutual: true, updatedAt: serverTimestamp() }).catch(() => {});
    await linkFriends(myUid, targetUid).catch(() => {});
    return true;
  }
  return false;
}

// Pasar: se guarda para no volver a mostrar esa tarjeta
export async function passUserCloud(myUid: ID, targetUid: ID): Promise<void> {
  const f = fb(); if (!f || !myUid || !targetUid) return;
  await setDoc(doc(f.db, "hearts", heartDocId(myUid, targetUid)), {
    fromUid: myUid, toUid: targetUid, kind: "pass", mutual: false, createdAt: serverTimestamp(),
  }, { merge: true }).catch(() => {});
}

// A quienes ya di like o pasé (para excluirlos de la pila)
export function subscribeMyHeartTargets(myUid: ID | null, cb: (uids: ID[]) => void): () => void {
  const f = fb(); if (!f || !myUid) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "hearts"), where("fromUid", "==", myUid)), (snap) => {
    const uids: ID[] = [];
    snap.forEach((d) => { const t = (d.data() as any)?.toUid; if (t) uids.push(t); });
    cb(uids);
  }, () => cb([]));
}

// Likes recibidos que aún no respondo (¡le gustas!)
export function subscribeIncomingLikes(myUid: ID | null, cb: (list: HeartCard[]) => void): () => void {
  const f = fb(); if (!f || !myUid) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "hearts"), where("toUid", "==", myUid)), (snap) => {
    const list: HeartCard[] = [];
    snap.forEach((d) => {
      const v = d.data() as any;
      if (v?.kind !== "like" || v?.mutual) return;
      list.push({ uid: v.fromUid, name: v.fromName || "Alguien", photo: v.fromPhoto ?? undefined, grad: v.fromGrad ?? undefined, bio: "", mutual: false });
    });
    cb(list);
  }, () => cb([]));
}

// Coincidencias confirmadas: los dos dieron like
export function subscribeMyMatches(myUid: ID | null, cb: (list: HeartCard[]) => void): () => void {
  const f = fb(); if (!f || !myUid) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "hearts"), where("toUid", "==", myUid)), (snap) => {
    const list: HeartCard[] = [];
    snap.forEach((d) => {
      const v = d.data() as any;
      if (v?.kind !== "like" || !v?.mutual) return;
      list.push({ uid: v.fromUid, name: v.fromName || "Alguien", photo: v.fromPhoto ?? undefined, grad: v.fromGrad ?? undefined, bio: "", mutual: true });
    });
    cb(list);
  }, () => cb([]));
}

export function subscribeFollowersCount(creatorUid: ID | null, cb: (n: number) => void): () => void {
  const f = fb();
  if (!f || !creatorUid) { cb(0); return () => {}; }
  return onSnapshot(query(collection(f.db, "follows"), where("creatorUid", "==", creatorUid)), (snap) => cb(snap.size), () => cb(0));
}

// ============ LIKES DEL DIRECTO (tocar la pantalla) ============
export async function bumpLiveLikes(channelId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "channels", channelId), { "live.likes": increment(1) }); } catch { /* */ }
}

// ============ COMENTARIOS EN EL DIRECTO ============
export interface LiveComment { id: ID; uid: ID; name: string; text: string; at: number }

export function subscribeLiveComments(channelId: ID, cb: (list: LiveComment[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "channels", channelId, "comments"), orderBy("createdAt", "desc"), limit(30)), (snap) => {
    const list = snap.docs.map((d) => {
      const v: any = d.data();
      return { id: d.id, uid: v.uid, name: v.name ?? "Alguien", text: v.text ?? "", at: tsMillis(v.createdAt) };
    }).reverse(); // más viejos arriba, más nuevos abajo
    cb(list);
  }, () => cb([]));
}

export async function sendLiveComment(channelId: ID, myUid: ID, myName: string, text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const clean = (text || "").trim().slice(0, 160);
  if (!clean) return;
  await addDoc(collection(f.db, "channels", channelId, "comments"), {
    uid: myUid, name: myName, text: clean, createdAt: serverTimestamp(),
  });
}

// ============ NIVEL DE FAN (cuánto le has regalado a un creador) ============
// Se guarda por canal: channels/{id}/fans/{miUid}
export function fanLevelOf(coins: number): number {
  const c = coins || 0;
  if (c >= 5000) return 6;
  if (c >= 1000) return 5;
  if (c >= 500) return 4;
  if (c >= 100) return 3;
  if (c >= 50) return 2;
  if (c >= 10) return 1;
  return 0;
}
export const FAN_NAMES = ["", "Fan", "Fan bronce", "Fan plata", "Fan oro", "Fan diamante", "Fan leyenda"];

export function subscribeFanLevel(channelId: ID | null, myUid: ID | null, cb: (coins: number) => void): () => void {
  const f = fb();
  if (!f || !channelId || !myUid) { cb(0); return () => {}; }
  return onSnapshot(doc(f.db, "channels", channelId, "fans", myUid), (snap) => cb((snap.data() as any)?.coins ?? 0), () => cb(0));
}

// ============ EVENTOS DE REGALO (animaciones que ve todo el directo) ============
export interface LiveGiftEvent {
  id: ID; fromUid: ID; toUid: ID; giftName: string; emoji: string;
  coins: number; animation: string; color?: string;
}

export function subscribeLiveGiftEvents(channelId: ID, cb: (list: LiveGiftEvent[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "channels", channelId, "giftEvents"), orderBy("createdAt", "desc"), limit(10)), (snap) => {
    const list = snap.docs.map((d) => {
      const v: any = d.data();
      return { id: d.id, fromUid: v.fromUid, toUid: v.toUid, giftName: v.giftName ?? "Regalo", emoji: v.emoji ?? "🎁", coins: v.coins ?? 0, animation: v.animation ?? "auto", color: v.color };
    });
    cb(list);
  }, () => cb([]));
}

// ============ VENTANITAS: el anfitrión SUBE a un seguidor al directo ============
// Documento por invitado: channels/{id}/guestSlots/{guestUid}
// { guestUid, guestName, hostUid, status: invited|accepted, guestOffer, hostAnswer, guestIce[], hostIce[] }
export type SdpKind = "offer" | "answer";
export interface Signaling { type: SdpKind; sdp: string }

export interface GuestSlot {
  id: ID; guestUid: ID; guestName?: string; hostUid: ID;
  status: "invited" | "accepted";
  guestOffer?: Signaling | null;
  hostAnswer?: Signaling | null;
  guestIce?: RTCIceCandidateInit[];
  hostIce?: RTCIceCandidateInit[];
}

export function subscribeGuestSlots(channelId: ID, cb: (slots: GuestSlot[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "channels", channelId, "guestSlots"), (snap) => {
    const list = snap.docs.map((d) => {
      const v: any = d.data();
      return {
        id: d.id, guestUid: v.guestUid, guestName: v.guestName, hostUid: v.hostUid,
        status: v.status === "accepted" ? "accepted" : "invited",
        guestOffer: v.guestOffer ?? null, hostAnswer: v.hostAnswer ?? null,
        guestIce: v.guestIce ?? [], hostIce: v.hostIce ?? [],
      } as GuestSlot;
    });
    cb(list);
  }, () => cb([]));
}

export async function inviteGuest(channelId: ID, guestUid: ID, guestName: string, hostUid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await setDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid), {
    guestUid, guestName: guestName.slice(0, 60), hostUid,
    status: "invited", guestOffer: null, hostAnswer: null,
    guestIce: [], hostIce: [], createdAt: serverTimestamp(),
  });
}

export async function acceptGuestInvite(channelId: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "channels", channelId, "guestSlots", myUid), { status: "accepted" });
}

export async function rejectGuestInvite(channelId: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "channels", channelId, "guestSlots", myUid)).catch(() => {});
}

export async function removeGuest(channelId: ID, guestUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid)).catch(() => {});
}

// Escrituras de señalización de la ventanita
export async function writeGuestOffer(channelId: ID, guestUid: ID, offer: Signaling): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid), { guestOffer: offer, guestIce: [] }).catch(() => {});
}
export async function writeHostAnswer(channelId: ID, guestUid: ID, answer: Signaling): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid), { hostAnswer: answer, hostIce: [] }).catch(() => {});
}
export async function pushGuestIce(channelId: ID, guestUid: ID, c: RTCIceCandidateInit): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid), { guestIce: arrayUnion(c) }).catch(() => {});
}
export async function pushHostIce(channelId: ID, guestUid: ID, c: RTCIceCandidateInit): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "channels", channelId, "guestSlots", guestUid), { hostIce: arrayUnion(c) }).catch(() => {});
}

// ---------- Retiros de creadores ----------
export async function requestWithdrawalCloud(usd: number, coins: number): Promise<void> {
  const f = fb(); const me = currentAuthUid();
  if (!f || !me) throw new Error("Sin sesión");
  const prof = await getUser(me);
  const myGold = await getDoc(doc(f.db, "users", me));
  const available = (myGold.data() as any)?.giftsReceivedCoins ?? 0;
  if (coins > available) throw new Error("Ganancias insuficientes");
  await updateDoc(doc(f.db, "users", me), { giftsReceivedCoins: increment(-coins) });
  await addDoc(collection(f.db, "withdrawals"), {
    uid: me, name: prof?.name ?? "", usd, coins,
    status: "pendiente", createdAt: serverTimestamp(),
  });
}

export function subscribeWithdrawals(cb: (list: WithdrawalDoc[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "withdrawals"), (snap) => {
    const list = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }))
      .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    cb(list);
  }, () => cb([]));
}

export async function adminProcessWithdrawal(id: ID, uid: ID, status: "pagado" | "rechazado"): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "withdrawals", id), { status, processedAt: serverTimestamp() });
  if (status === "rechazado") {
    // Devuelve los coins al creador
    const w = await getDoc(doc(f.db, "withdrawals", id));
    const coins = (w.data() as any)?.coins ?? 0;
    if (coins > 0) await updateDoc(doc(f.db, "users", uid), { giftsReceivedCoins: increment(coins) });
  }
}

// ---------- Música (biblioteca libre + subidas del admin) ----------
export function subscribeMusic(cb: (list: MusicTrack[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "music"), (snap) => {
    const list = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }))
      .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    cb(list);
  }, () => cb([]));
}

export async function adminAddMusic(track: Omit<MusicTrack, "id" | "createdAt">): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await addDoc(collection(f.db, "music"), { ...track, createdAt: serverTimestamp() });
}

export async function adminDeleteMusic(id: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "music", id));
}

// ---------- Publicidad ----------
export function subscribeAds(cb: (list: AdDoc[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "ads"), (snap) => {
    const list = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }))
      .filter((a: any) => a.active)
      .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    cb(list);
  }, () => cb([]));
}

export async function adminSetAd(ad: Omit<AdDoc, "id" | "createdAt"> & { id?: ID }): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  if (ad.id) {
    await setDoc(doc(f.db, "ads", ad.id), { ...ad, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    await addDoc(collection(f.db, "ads"), { ...ad, createdAt: serverTimestamp() });
  }
}

export async function adminDeleteAd(id: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "ads", id));
}

// ---------- MONETIZACIÓN RÁPIDA · config/monetization ----------
// Interruptores que el dueño controla desde su panel:
//   adsOn    → anuncios visibles en Blynk (sí/no)
//   adsEvery → cada cuántas publicaciones aparece un anuncio
export interface MonetizationConfig { adsOn: boolean; adsEvery: number }
const MONET_DEFAULT: MonetizationConfig = { adsOn: true, adsEvery: 4 };

export function subscribeMonetization(cb: (m: MonetizationConfig) => void): () => void {
  const f = fb(); if (!f) { cb(MONET_DEFAULT); return () => {}; }
  return onSnapshot(doc(f.db, "config", "monetization"),
    (snap) => {
      const d = snap.data() as any;
      cb({
        adsOn: d?.adsOn !== false,
        adsEvery: Math.max(1, Math.min(12, Math.round(Number(d?.adsEvery) || MONET_DEFAULT.adsEvery))),
      });
    },
    () => cb(MONET_DEFAULT));
}

export async function adminSetMonetization(patch: Partial<MonetizationConfig>): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await setDoc(doc(f.db, "config", "monetization"), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}

// ---------- DIAGNÓSTICO · el agente que revisa toda la app ----------
// Corre chequeos REALES contra Firebase y las APIs del servidor y
// devuelve una fila por área del sistema. Se usa en el panel de
// administrador (sección Diagnóstico): verde = bien, ámbar = lento,
// rojo = hay que atenderlo.
export interface DiagRow { name: string; state: "ok" | "lento" | "error"; detail: string; ms: number }

// Envuelve una suscripción de Firestore y se resuelve con su primer dato
// (o "lento" si en 7 s no llegó nada: normalmente falta un índice).
function diagFirst<T>(sub: (cb: (v: T) => void) => () => void, ms = 7000): Promise<{ state: "ok" | "lento"; n: number }> {
  return new Promise((res) => {
    let done = false;
    let un: (() => void) | undefined;
    const finish = (r: { state: "ok" | "lento"; n: number }) => {
      if (done) return;
      done = true; window.clearTimeout(t);
      try { un?.(); } catch { /* */ }
      res(r);
    };
    const t = window.setTimeout(() => finish({ state: "lento", n: 0 }), ms);
    try {
      un = sub((v: any) => {
        const n = Array.isArray(v) ? v.length : (v ? 1 : 0);
        finish({ state: "ok", n });
      });
    } catch { finish({ state: "lento", n: 0 }); }
  });
}

export async function diagRun(): Promise<DiagRow[]> {
  const rows: DiagRow[] = [];
  const f = fb();
  if (!f || typeof window === "undefined") {
    return [{ name: "Firebase", state: "error", detail: "No está configurado en este aparato", ms: 0 }];
  }
  const u = f.auth.currentUser;

  // 1 · Sesión del dueño
  rows.push({
    name: "Sesión del dueño",
    state: u ? (u.emailVerified ? "ok" : "lento") : "error",
    detail: u
      ? `${u.email || "sin correo"}${u.emailVerified ? " · correo verificado" : " · correo SIN verificar (confírmalo en tu Gmail)"}`
      : "no hay sesión iniciada",
    ms: 0,
  });

  const uid = u?.uid;
  if (!uid) {
    rows.push({ name: "Firestore", state: "error", detail: "sin sesión no se puede probar la base", ms: 0 });
    return rows;
  }

  // 2 · Escritura real (la marca de conexión que la app guarda normalmente)
  let t0 = Date.now();
  try {
    await heartbeat(uid);
    rows.push({ name: "Firestore · escritura", state: "ok", detail: "guardó la marca de conexión", ms: Date.now() - t0 });
  } catch (e: any) {
    rows.push({ name: "Firestore · escritura", state: "error", detail: String(e?.code || e?.message || "permiso denegado"), ms: Date.now() - t0 });
  }

  // 3 · Lectura del perfil propio
  t0 = Date.now();
  try {
    const snap = await getDoc(doc(f.db, "users", uid));
    rows.push({ name: "Firestore · lectura", state: snap.exists() ? "ok" : "lento", detail: snap.exists() ? "perfil leído correctamente" : "tu perfil aún no existe en la base", ms: Date.now() - t0 });
  } catch (e: any) {
    rows.push({ name: "Firestore · lectura", state: "error", detail: String(e?.code || e?.message || "error de lectura"), ms: Date.now() - t0 });
  }

  // 4 · Wyless (mensajería)
  const t1 = Date.now();
  const chats = await diagFirst((cb) => subscribeChats(uid, cb));
  rows.push({ name: "Wyless · chats", state: chats.state, detail: chats.state === "ok" ? `${chats.n} chats cargados` : "sin respuesta en 7 s (revisa los índices que Firestore pida)", ms: Date.now() - t1 });

  // 5 · Blynk (publicaciones)
  const t2 = Date.now();
  const posts = await diagFirst((cb) => subscribePosts(uid, cb));
  rows.push({ name: "Blynk · publicaciones", state: posts.state, detail: posts.state === "ok" ? `${posts.n} publicaciones cargadas` : "sin respuesta en 7 s (revisa los índices que Firestore pida)", ms: Date.now() - t2 });

  // 6 · Monedero
  const t3 = Date.now();
  const gold = await diagFirst((cb) => subscribeMyProfile(uid, cb));
  rows.push({ name: "Monedero Gold Coins", state: gold.state, detail: gold.state === "ok" ? "saldo, nivel y datos accesibles" : "sin respuesta en 7 s", ms: Date.now() - t3 });

  // 7 · Publicidad
  const t4 = Date.now();
  const ads = await diagFirst(subscribeAds);
  rows.push({ name: "Publicidad", state: ads.state, detail: ads.state === "ok" ? `${ads.n} anuncios activos en el catálogo` : "sin respuesta en 7 s", ms: Date.now() - t4 });

  // 8 · API de ShaamView
  t0 = Date.now();
  try {
    const r = await fetch("/api/shaam", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const j = await r.json().catch(() => ({} as any));
    const good = j?.error === "sin_prompt";
    rows.push({ name: "ShaamView · estudio IA", state: good ? "ok" : "lento", detail: good ? "el servidor responde correctamente" : `respuesta inesperada (HTTP ${r.status})`, ms: Date.now() - t0 });
  } catch {
    rows.push({ name: "ShaamView · estudio IA", state: "error", detail: "el servidor no responde", ms: Date.now() - t0 });
  }

  // 9 · API de Job
  t0 = Date.now();
  try {
    const r = await fetch("/api/job", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const j = await r.json().catch(() => ({} as any));
    const good = j?.error === "sin_mensaje";
    rows.push({ name: "Job · asistente IA", state: good ? "ok" : "lento", detail: good ? "el servidor responde correctamente" : `respuesta inesperada (HTTP ${r.status})`, ms: Date.now() - t0 });
  } catch {
    rows.push({ name: "Job · asistente IA", state: "error", detail: "el servidor no responde", ms: Date.now() - t0 });
  }

  // 10 · Versión instalada en este aparato
  try {
    const keys = await caches.keys();
    const v = keys.find((k) => k.startsWith("heyu-"));
    rows.push({ name: "Versión en este aparato", state: v ? "ok" : "lento", detail: v ? `${v} · service worker activo` : "sin caché guardada (abre la app instalada en tu teléfono)", ms: 0 });
  } catch {
    rows.push({ name: "Versión en este aparato", state: "lento", detail: "no se pudo leer la versión del service worker", ms: 0 });
  }

  return rows;
}

// ---------- Borradores de stickers creados con IA ----------
export async function submitStickerDraft(d: { name: string; prompt: string; emoji: string; color: string; priceCoins: number }): Promise<void> {
  const f = fb(); const me = currentAuthUid();
  if (!f || !me) throw new Error("Sin sesión");
  await addDoc(collection(f.db, "stickerDrafts"), {
    uid: me, ...d, status: "pendiente", createdAt: serverTimestamp(),
  });
}

export function subscribeStickerDrafts(cb: (list: StickerDraft[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "stickerDrafts"), (snap) => {
    const list = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }))
      .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    cb(list);
  }, () => cb([]));
}

export async function adminSetDraftStatus(id: ID, status: "aprobado" | "rechazado"): Promise<void> {
  const f = fb(); if (!f) return;
  await updateDoc(doc(f.db, "stickerDrafts", id), { status, reviewedAt: serverTimestamp() });
}

// ---------- ADMIN: usuarios ----------
export function subscribeAllUsers(cb: (rows: AdminUserRow[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "users"), (snap) => {
    const rows = snap.docs.map((d) => {
      const v: any = d.data();
      return {
        uid: d.id, name: v.name, email: v.email, phone: v.phone, role: v.role,
        grad: v.grad ?? ["#8b5cf6", "#ec4899"],
        goldCoins: v.goldCoins ?? 0, goldCoinsGifted: v.goldCoinsGifted ?? 0,
        giftsReceivedCoins: v.giftsReceivedCoins ?? 0,
        giftsSentCoins: v.giftsSentCoins ?? 0, platformShareCoins: v.platformShareCoins ?? 0,
        banned: !!v.banned, shaamAccess: !!v.shaamAccess, promo: !!v.promo,
        createdAt: tsMillis(v.createdAt), lastSeen: tsMillis(v.lastSeen),
      };
    }).sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
    cb(rows);
  }, () => cb([]));
}

// Borra el perfil de un usuario (el documento; la cuenta de Auth se borra
// aparte desde Firebase Console, el admin panel avisa de ello)
export async function adminDeleteUserDoc(uid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await deleteDoc(doc(f.db, "users", uid));
}

// El admin REGALA coins a un usuario: son monedas regaladas por la app,
// NO se pueden retirar como dinero real (solo uso dentro de la app).
export async function adminGiveCoins(uid: ID, coins: number): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "users", uid), { goldCoinsGifted: increment(coins) });
}

// ============ COMPRAS DE GOLD COINS (tarjeta de débito/crédito) ============
// 1 dólar = 100 Gold Coins (cada moneda vale $0.01 USD).
export interface CoinPack { id: string; usd: number; coins: number }
export const COIN_PACKS: CoinPack[] = [
  { id: "p10",  usd: 10,  coins: 1000 },
  { id: "p15",  usd: 15,  coins: 1500 },
  { id: "p20",  usd: 20,  coins: 2000 },
  { id: "p30",  usd: 30,  coins: 3000 },
  { id: "p50",  usd: 50,  coins: 5000 },
  { id: "p70",  usd: 70,  coins: 7000 },
  { id: "p100", usd: 100, coins: 10000 },
  { id: "p150", usd: 150, coins: 15000 },
  { id: "p200", usd: 200, coins: 20000 },
  { id: "p250", usd: 250, coins: 25000 },
  { id: "p300", usd: 300, coins: 30000 },
  { id: "p500", usd: 500, coins: 50000 },
];

export interface GoldPurchaseDoc {
  id: ID; uid: ID; name?: string; packId: string; usd: number; coins: number;
  demo?: boolean; createdAt?: any;
}

// Acredita una compra YA VERIFICADA (el servidor validó el pago con la pasarela
// en /api/verify-session). El documento goldPurchases/{sessionId} se crea UNA
// sola vez: si ya existe, no vuelve a acreditar (protección anti doble crédito).
// Devuelve true si se acreditaron las monedas ahora.
export async function creditPurchaseCloud(p: {
  sessionId: string; uid: ID; name?: string; packId: string; usd: number; coins: number; demo?: boolean;
}): Promise<boolean> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = doc(f.db, "goldPurchases", p.sessionId);
  let credited = false;
  await runTransaction(f.db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) return;             // ya estaba acreditada
    tx.set(ref, {
      uid: p.uid, name: p.name ?? "", packId: p.packId, usd: p.usd, coins: p.coins,
      sessionId: p.sessionId, demo: p.demo ?? false, createdAt: serverTimestamp(),
    });
    tx.update(doc(f.db, "users", p.uid), { goldCoins: increment(p.coins) });
    credited = true;
  });
  return credited;
}

// Historial de compras (lo ve el admin; el usuario ve las suyas con reglas)
export function subscribeGoldPurchases(cb: (list: GoldPurchaseDoc[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) =>
    onSnapshot(collection(f.db, "goldPurchases"), (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as any), id: d.id }))
        .sort((a: any, b: any) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      cb(list);
    }, () => retry())
  );
}

// STUDIO IA · imágenes con IA desde el botón "+"
export const STUDIO_FREE_TRIES = 3;      // primeras imágenes gratis
export const STUDIO_COST_COINS = 50;     // después cuestan 50 Gold Coins

export function subscribeStudioState(myUid: ID, cb: (freeUsed: number) => void): () => void {
  const f = fb(); if (!f) { cb(0); return () => {}; }
  return onSnapshot(doc(f.db, "users", myUid), (snap) => cb((snap.data() as any)?.ravenFreeUsed ?? 0), () => cb(0));
}

// Cobra una imagen de Studio: las 3 primeras son gratis; después cobra 50
// coins (primero salen las REGALADAS por la app y luego las COMPRADAS).
export async function chargeStudioImage(myUid: ID): Promise<"free" | "paid"> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const snap = await getDoc(doc(f.db, "users", myUid));
  const freeUsed = (snap.data() as any)?.ravenFreeUsed ?? 0;
  if (freeUsed < STUDIO_FREE_TRIES) {
    await updateDoc(doc(f.db, "users", myUid), { ravenFreeUsed: increment(1) });
    return "free";
  }
  await spendCoinsCloud(myUid, STUDIO_COST_COINS);
  return "paid";
}

// ---------- ADMIN: estadísticas del dashboard ----------
export interface AdminStats {
  users: number; posts: number; chats: number; channels: number;
  orders: number; gifts: number; ads: number; music: number; drafts: number;
}
export async function adminStats(): Promise<AdminStats> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const count = async (col: string): Promise<number> => {
    try {
      const snap = await getCountFromServer(query(collection(f.db, col)));
      return snap.data().count;
    } catch { return 0; }
  };
  const [users, posts, chats, channels, orders, gifts, ads, music, drafts] = await Promise.all([
    count("users"), count("posts"), count("chats"), count("channels"),
    count("orders"), count("goldLedger"), count("ads"), count("music"), count("stickerDrafts"),
  ]);
  return { users, posts, chats, channels, orders, gifts, ads, music, drafts };
}

// ---------- ADMIN: catálogo de regalos (crear/borrar) ----------
export async function adminSetGift(gift: Omit<GiftItem, "id"> & { id?: ID }): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  if (gift.id) {
    await setDoc(doc(f.db, "giftCatalog", gift.id), { ...gift, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    await addDoc(collection(f.db, "giftCatalog"), { ...gift, createdAt: serverTimestamp() });
  }
}

export async function adminDeleteGift(id: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "giftCatalog", id));
}

// ============================================================
// CINE · SALAS PARA VER VIDEOS Y PELÍCULAS EN GRUPO
// (función original de Hey U!, dentro del botón "+")
//
// raveRooms/{roomId} = { name, code, hostUid, hostName, queue[],
//                        current, playing, pos, posAt, sharedControl,
//                        active, createdAt }
// raveRooms/{roomId}/members/{uid}  = presencia con latido
// raveRooms/{roomId}/chat/{id}      = comentarios y reacciones
// raveRooms/{roomId}/voice/{uid}    = señalización WebRTC (voz malla)
// ============================================================

export interface CineVideo {
  key: string;                 // clave estable dentro de la cola
  kind: "youtube" | "file";
  videoId?: string;            // solo para enlaces de video embebidos
  url: string;
  title: string;
  addedBy: ID;
  addedByName: string;
}

export interface CineRoomInfo {
  id: ID;
  name: string;
  code: string;
  hostUid: ID;
  hostName: string;
  queue: CineVideo[];
  current: number;
  playing: boolean;
  pos: number;                 // segundos donde va el video
  posAt: number;               // reloj (ms) del anfitrión cuando escribió pos
  sharedControl: boolean;      // control compartido (todos mueven el video)
  active: boolean;
  createdAt: number;
}

export interface CineMember {
  uid: ID; name: string; grad?: [string, string]; photo?: string; at: number;
}

export interface CineChatMsg {
  id: ID; uid: ID; name: string; grad?: [string, string];
  text: string; kind: "msg" | "react"; at: number;
}

function cineRoomFromDoc(id: ID, v: any): CineRoomInfo {
  return {
    id,
    name: v?.name ?? "Sala de cine",
    code: v?.code ?? "",
    hostUid: v?.hostUid ?? "",
    hostName: v?.hostName ?? "",
    queue: Array.isArray(v?.queue) ? (v.queue as CineVideo[]) : [],
    current: Math.max(0, Number(v?.current ?? 0) || 0),
    playing: !!v?.playing,
    pos: Number(v?.pos ?? 0) || 0,
    posAt: Number(v?.posAt ?? 0) || 0,
    sharedControl: !!v?.sharedControl,
    active: v?.active !== false,
    createdAt: tsMillis(v?.createdAt),
  };
}

// Código corto para invitar amigos (sin letras confusas)
const CINE_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function cineNewCode(): string {
  let c = "";
  for (let i = 0; i < 5; i++) c += CINE_CODE_CHARS[Math.floor(Math.random() * CINE_CODE_CHARS.length)];
  return c;
}

export async function cineCreateRoom(host: { uid: ID; name: string }, name: string, firstVideo: CineVideo): Promise<ID> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const ref = doc(collection(f.db, "raveRooms"));
  await setDoc(ref, {
    name: (name || "Sala de cine").slice(0, 60),
    code: cineNewCode(),
    hostUid: host.uid,
    hostName: (host.name || "Anfitrión").slice(0, 40),
    queue: [firstVideo],
    current: 0,
    playing: false,
    pos: 0,
    posAt: 0,
    sharedControl: false,
    active: true,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// Busca una sala activa por su código corto (sin índices compuestos)
export async function cineFindRoomByCode(codeRaw: string): Promise<ID | null> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const code = (codeRaw || "").trim().toUpperCase();
  if (!code) return null;
  try {
    const snap = await getDocs(query(collection(f.db, "raveRooms"), where("code", "==", code), limit(5)));
    const hit = snap.docs.find((d) => (d.data() as any)?.active !== false);
    return hit ? hit.id : null;
  } catch { return null; }
}

// Lista de salas activas para "ver en grupo ahora" (orden local)
export function subscribeCineRooms(cb: (rooms: CineRoomInfo[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "raveRooms"), where("active", "==", true), limit(25)), (snap) => {
    const list = snap.docs.map((d) => cineRoomFromDoc(d.id, d.data()));
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    cb(list);
  }, () => cb([]));
}

export function subscribeCineRoom(roomId: ID, cb: (room: CineRoomInfo | null) => void): () => void {
  const f = fb(); if (!f) { cb(null); return () => {}; }
  return onSnapshot(doc(f.db, "raveRooms", roomId), (snap) => {
    cb(snap.exists() ? cineRoomFromDoc(roomId, snap.data()) : null);
    // En error de red mantenemos el último estado (no simulamos cierre)
  });
}

// Parche de sala: reproducción (playing/pos/posAt), cola, control compartido…
export async function cineUpdateRoom(roomId: ID, patch: Partial<Pick<CineRoomInfo, "playing" | "pos" | "posAt" | "current" | "sharedControl" | "queue" | "name" | "active">>): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "raveRooms", roomId), patch as any);
}

export async function cineQueueAdd(roomId: ID, video: CineVideo): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "raveRooms", roomId), { queue: arrayUnion(video) });
}

export async function cineQueueRemove(roomId: ID, videoKey: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const snap = await getDoc(doc(f.db, "raveRooms", roomId));
  const queue: CineVideo[] = (snap.data() as any)?.queue ?? [];
  await updateDoc(doc(f.db, "raveRooms", roomId), { queue: queue.filter((v) => v.key !== videoKey) });
}

// Presencia en la sala (latido cada 10 s, igual que la audiencia del directo)
export function cineMember(roomId: ID, me: { uid: ID; name: string; grad?: [string, string]; photo?: string }): { beat: () => Promise<void>; leave: () => Promise<void> } {
  const f = fb(); if (!f) return { beat: async () => {}, leave: async () => {} };
  const ref = doc(f.db, "raveRooms", roomId, "members", me.uid);
  const beat = async () => {
    try {
      await setDoc(ref, { uid: me.uid, name: (me.name || "Invitado").slice(0, 40), grad: me.grad ?? null, photo: me.photo ?? null, at: serverTimestamp() }, { merge: true });
    } catch { /* */ }
  };
  const leave = async () => { try { await deleteDoc(ref); } catch { /* */ } };
  void beat();
  return { beat, leave };
}

export function subscribeCineMembers(roomId: ID, cb: (list: CineMember[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "raveRooms", roomId, "members"), (snap) => {
    const now = Date.now();
    const list = snap.docs.map((d) => {
      const v: any = d.data();
      return { uid: d.id, name: v.name ?? "Invitado", grad: v.grad ?? undefined, photo: v.photo ?? undefined, at: tsMillis(v.at) || now };
    }).filter((m) => now - m.at < 35000);
    cb(list);
  }, () => cb([]));
}

export async function cineSendChat(roomId: ID, msg: { uid: ID; name: string; grad?: [string, string]; text: string; kind: "msg" | "react" }): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const clean = (msg.text || "").trim().slice(0, 200);
  if (!clean) return;
  await addDoc(collection(f.db, "raveRooms", roomId, "chat"), {
    uid: msg.uid, name: (msg.name || "Invitado").slice(0, 40), grad: msg.grad ?? null,
    text: clean, kind: msg.kind, createdAt: serverTimestamp(),
  });
}

export function subscribeCineChat(roomId: ID, cb: (list: CineChatMsg[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(query(collection(f.db, "raveRooms", roomId, "chat"), orderBy("createdAt", "desc"), limit(80)), (snap) => {
    const list = snap.docs.map((d) => {
      const v: any = d.data();
      const kind: "msg" | "react" = v.kind === "react" ? "react" : "msg";
      return { id: d.id, uid: v.uid, name: v.name ?? "Invitado", grad: v.grad ?? undefined, text: v.text ?? "", kind, at: tsMillis(v.createdAt) };
    }).reverse();
    cb(list);
  }, () => cb([]));
}

// ---------- Señalización de voz (WebRTC malla, una sala pequeña) ----------
// Todo el estado del par (A→B) vive en el slot de B: offers.A, answers.A,
// ice.A (candidatos de A) e ice.B (candidatos de B). Así cualquiera lee el
// slot de B y cada quien escribe su propio par.
export type CineVoiceSlots = Record<string, any>;

export async function cineVoiceEnsure(roomId: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await setDoc(doc(f.db, "raveRooms", roomId, "voice", myUid), {
    uid: myUid, offers: {}, answers: {}, ice: {}, at: serverTimestamp(),
  }, { merge: true });
}

export async function cineVoiceLeave(roomId: ID, myUid: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await deleteDoc(doc(f.db, "raveRooms", roomId, "voice", myUid)); } catch { /* */ }
}

export async function cineVoiceOffer(roomId: ID, slotUid: ID, fromUid: ID, offer: { type: string; sdp: string }): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    // merge:true crea el documento si aún no existe (evita carreras al entrar)
    await setDoc(doc(f.db, "raveRooms", roomId, "voice", slotUid), {
      [`offers.${fromUid}`]: offer, [`answers.${fromUid}`]: deleteField(), [`ice.${fromUid}`]: [],
    }, { merge: true });
  } catch { /* */ }
}

export async function cineVoiceAnswer(roomId: ID, slotUid: ID, fromUid: ID, answer: { type: string; sdp: string }): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await setDoc(doc(f.db, "raveRooms", roomId, "voice", slotUid), { [`answers.${fromUid}`]: answer }, { merge: true });
  } catch { /* */ }
}

export async function cineVoiceIce(roomId: ID, slotUid: ID, fromUid: ID, candidate: any): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    await setDoc(doc(f.db, "raveRooms", roomId, "voice", slotUid), { [`ice.${fromUid}`]: arrayUnion(candidate) }, { merge: true });
  } catch { /* */ }
}

export function subscribeCineVoice(roomId: ID, cb: (slots: CineVoiceSlots) => void): () => void {
  const f = fb(); if (!f) { cb({}); return () => {}; }
  return onSnapshot(collection(f.db, "raveRooms", roomId, "voice"), (snap) => {
    const slots: CineVoiceSlots = {};
    snap.docs.forEach((d) => { slots[d.id] = d.data(); });
    cb(slots);
  }, () => cb({}));
}

// ============================================================
// SHAAMVIEW · estudio de animes, historias y mangas con IA
// El usuario describe su idea (voz o texto), Job crea la "biblia"
// de la historia (título, personajes, poderes, mundo) y genera las
// viñetas del capítulo. Cada historia queda guardada y se puede
// CONTINUAR ("continuamos con la historia X") porque toda la
// memoria vive en Firestore.
// Economy: 3 creaciones gratis CADA DÍA (hasta nueva orden del
// administrador); después cuestan SHAM_COST_COINS Gold Coins por
// capítulo (o acceso VIP del admin).
// ============================================================
export const SHAM_FREE_USES = 3;      // creaciones gratis por día
export const SHAM_COST_COINS = 50;    // después cada capítulo cuesta 50 Gold Coins

export interface ShamCharacter { name: string; role?: string; appearance: string; powers?: string }
export interface ShamPanel { img: string; narration: string }
export interface ShamChapter { number: number; title: string; hook?: string; createdAt?: number; panels: ShamPanel[] }
export interface ShamStory {
  id: ID; uid: ID; name?: string; grad?: [string, string];
  title: string; genre?: string; world?: string; styleNote?: string; kids?: boolean;
  characters: ShamCharacter[]; chapters: ShamChapter[];
  cover?: string; chaptersCount?: number; seed?: number;
  createdAt?: number; updatedAt?: number;
}

// Configuración global de la sección (la controla el administrador):
// enabled = sección visible; openToAll = cualquiera la usa (si false,
// solo usuarios con acceso VIP concedido por el admin).
export interface ShaamConfig { enabled: boolean; openToAll: boolean }
export function subscribeShaamConfig(cb: (c: ShaamConfig) => void): () => void {
  const f = fb(); if (!f) { cb({ enabled: true, openToAll: true }); return () => {}; }
  return onSnapshot(doc(f.db, "config", "shaamview"),
    (snap) => {
      const d: any = snap.data() || {};
      cb({ enabled: d.enabled !== false, openToAll: d.openToAll !== false });
    },
    () => cb({ enabled: true, openToAll: true }));
}

export async function adminSetShaamConfig(patch: Partial<ShaamConfig>): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await setDoc(doc(f.db, "config", "shaamview"), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}

// Día de hoy como "2026-12-29" según el reloj del dispositivo;
// con esto el contador de creaciones gratis se reinicia cada día.
function shaamToday(): string {
  try { return new Date().toLocaleDateString("en-CA"); } catch { return ""; }
}

// Cuántas creaciones gratis lleva usadas HOY este usuario
// (si el contador es de un día anterior, ya no cuenta: hoy renueva)
export function subscribeShaamState(myUid: ID, cb: (freeUsed: number) => void): () => void {
  const f = fb(); if (!f) { cb(0); return () => {}; }
  return onSnapshot(doc(f.db, "users", myUid), (snap) => {
    const d: any = snap.data() || {};
    const used = d.shaamFreeDay === shaamToday() ? (d.shaamFreeUsed ?? 0) : 0;
    cb(used);
  }, () => cb(0));
}

// Cobra un uso de ShaamView: las 3 primeras de CADA DÍA son gratis
// (hasta nueva orden); después cobra 50 coins (primero salen las
// REGALADAS y luego las COMPRADAS).
export async function chargeShaamUse(myUid: ID): Promise<{ kind: "free" | "paid"; giftedUsed: number; purchasedUsed: number }> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const snap = await getDoc(doc(f.db, "users", myUid));
  const d: any = snap.data() || {};
  const today = shaamToday();
  const mismoDia = d.shaamFreeDay === today;
  const freeUsed = mismoDia ? (d.shaamFreeUsed ?? 0) : 0;
  if (freeUsed < SHAM_FREE_USES) {
    if (mismoDia) {
      await updateDoc(doc(f.db, "users", myUid), { shaamFreeUsed: increment(1), shaamFreeDay: today });
    } else {
      // es un día nuevo: el contador arranca de cero hoy
      await updateDoc(doc(f.db, "users", myUid), { shaamFreeUsed: 1, shaamFreeDay: today });
    }
    return { kind: "free", giftedUsed: 0, purchasedUsed: 0 };
  }
  const res = await spendCoinsCloud(myUid, SHAM_COST_COINS);
  return { kind: "paid", ...res };
}

// Si la IA falla después de cobrar, se devuelve todo al usuario
export async function refundShaamUse(myUid: ID, charge: { kind: "free" | "paid"; giftedUsed: number; purchasedUsed: number }): Promise<void> {
  const f = fb(); if (!f) return;
  try {
    if (charge.kind === "free") {
      const d: any = (await getDoc(doc(f.db, "users", myUid))).data() || {};
      if (d.shaamFreeDay !== shaamToday()) return; // el contador ya pertenece a otro día
      await updateDoc(doc(f.db, "users", myUid), { shaamFreeUsed: increment(-1) });
    } else {
      await updateDoc(doc(f.db, "users", myUid), {
        goldCoinsGifted: increment(charge.giftedUsed || 0),
        goldCoins: increment(charge.purchasedUsed || 0),
      });
    }
  } catch { /* mejor esfuerzo */ }
}

// Biblioteca de historias propias (en tiempo real)
export function subscribeMyStories(uid: ID, cb: (list: ShamStory[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) => onSnapshot(
    query(collection(f.db, "shaamStories"), where("uid", "==", uid), limit(60)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as ShamStory));
      rows.sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0));
      cb(rows);
    },
    () => retry(),
  ));
}

// Guarda la historia recién creada (capítulo 1 incluido)
export async function saveShaamStory(myUid: ID, name: string, grad: [string, string], story: {
  title: string; genre?: string; world?: string; styleNote?: string; kids?: boolean;
  characters: ShamCharacter[]; chapter: { number: number; title: string; hook?: string; panels: ShamPanel[] };
  cover?: string; seed?: number;
}, promo?: boolean): Promise<ID> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const now = Date.now();
  const docData: any = {
    uid: myUid, name, grad,
    title: story.title.slice(0, 90),
    genre: (story.genre || "").slice(0, 60),
    world: (story.world || "").slice(0, 400),
    styleNote: (story.styleNote || "").slice(0, 160),
    kids: !!story.kids,
    characters: story.characters.slice(0, 4),
    chapters: [{ ...story.chapter, createdAt: now }],
    cover: story.cover || story.chapter.panels[0]?.img || "",
    chaptersCount: 1,
    seed: story.seed ?? 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (promo) docData.promo = true;
  const ref = await addDoc(collection(f.db, "shaamStories"), docData);
  return ref.id;
}

// Añade un capítulo nuevo a una historia existente (continuar)
export async function appendShaamChapter(storyId: ID, chapter: { number: number; title: string; hook?: string; panels: ShamPanel[] }): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "shaamStories", storyId), {
    chapters: arrayUnion({ ...chapter, createdAt: Date.now() }),
    chaptersCount: increment(1),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteShaamStory(storyId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  await deleteDoc(doc(f.db, "shaamStories", storyId));
}

// ============ SHAAMVIEW · administración ============
// Estadísticas: total de historias, capítulos y modo infantil
export async function shaamStatsAdmin(): Promise<{ stories: number; chapters: number; kids: number }> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  try {
    const snap = await getDocs(query(collection(f.db, "shaamStories"), limit(300)));
    let chapters = 0, kids = 0;
    snap.docs.forEach((d) => {
      const v: any = d.data();
      chapters += v.chaptersCount ?? (Array.isArray(v.chapters) ? v.chapters.length : 0);
      if (v.kids) kids += 1;
    });
    return { stories: snap.size, chapters, kids };
  } catch {
    return { stories: 0, chapters: 0, kids: 0 };
  }
}

// Da o quita el acceso VIP a ShaamView de un usuario (uso sin pagar)
export async function adminSetShaamAccess(uid: ID, granted: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "users", uid), { shaamAccess: granted, updatedAt: serverTimestamp() });
}

// Revierte los usos gratis de HOY de ShaamView de un usuario (para pruebas)
export async function adminResetShaamFree(uid: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "users", uid), { shaamFreeUsed: 0, shaamFreeDay: "", updatedAt: serverTimestamp() });
}

// ============ MODERACIÓN · bloquear usuarios ============
// Bloquear: marca la cuenta como suspendida y la añade a la lista
// global que oculta sus publicaciones del feed de todos.
export async function adminBanUser(uid: ID, banned: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "users", uid), { banned, updatedAt: serverTimestamp() });
  await setDoc(doc(f.db, "config", "banned"), {
    uids: banned ? arrayUnion(uid) : arrayRemove(uid),
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// Lista global de usuarios bloqueados (la lee la app para ocultar sus posts)
export function subscribeBannedUids(cb: (uids: ID[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(doc(f.db, "config", "banned"),
    (snap) => cb(((snap.data() as any)?.uids as ID[]) || []),
    () => cb([]));
}

// ============ MODERACIÓN · publicaciones ============
// Últimas publicaciones de TODA la red, para revisarlas y borrar
// las que rompan las normas de la comunidad.
export interface AdminPostRow {
  id: ID; uid: ID; name?: string; text?: string; media?: string;
  mediaKind?: "image" | "video"; at?: number;
}
export function subscribeAllPostsAdmin(cb: (rows: AdminPostRow[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) => onSnapshot(
    query(collection(f.db, "posts"), orderBy("at", "desc"), limit(100)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as AdminPostRow))),
    () => retry(),
  ));
}

// Últimas historias de Novedades (24 h) para moderar
export interface AdminStoryRow {
  id: ID; uid: ID; name?: string; text?: string; media?: string;
  kind?: string; at?: number;
}
export function subscribeAllStoriesAdmin(cb: (rows: AdminStoryRow[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) => onSnapshot(
    query(collection(f.db, "stories"), where("expiresAt", ">", new Date()), limit(150)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as AdminStoryRow))),
    () => retry(),
  ));
}

// Últimas publicaciones de los canales de Zyless para moderar
// (una lectura puntual: los mensajes viven dentro de cada canal)
export interface AdminChannelMsgRow {
  id: ID; channelId: ID; uid: ID; name?: string; text?: string; media?: string;
  mediaKind?: string; at?: number;
}
export async function fetchChannelMessagesAdmin(): Promise<AdminChannelMsgRow[]> {
  const f = fb(); if (!f) return [];
  const snap = await getDocs(collectionGroup(f.db, "messages"));
  const rows: AdminChannelMsgRow[] = [];
  for (const d of snap.docs) {
    const channelId = d.ref.parent.parent?.id;
    if (!channelId || !d.ref.parent.parent?.path.startsWith("channels/")) continue;
    const v: any = d.data();
    rows.push({ id: d.id, channelId, uid: v.uid, name: v.name, text: v.text, media: v.media, mediaKind: v.kind, at: tsMillis(v.at) });
  }
  rows.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return rows.slice(0, 150);
}

// ============================================================
// MODERACIÓN CON AVISO AL AUTOR · el dueño borra una publicación
// que rompe las reglas y el autor recibe:
//   1) Un mensaje en Wyless del chat oficial "Hey U!" con el motivo
//   2) El botón "Enviar a verificación" para pedir una segunda revisión
// La publicación se guarda en "revisiones" por si el dueño decide
// restaurarla tras la verificación.
// ============================================================
export interface RevisionDoc {
  id: ID;
  kind: "blynk" | "zyless" | "novedades";
  docId: ID;
  channelId?: ID;
  uid: ID;
  name?: string;
  text?: string;
  media?: string;
  motivo: string;
  label?: string;
  estado: "borrado" | "en_verificacion" | "restaurada" | "rechazada";
  avisoRef?: { chatId: ID; msgId: ID };
  data?: Record<string, unknown>;
  createdAt?: number;
}

export const MOTIVO_BASE = "Tu publicación rompe las reglas de la comunidad. Revísalas para seguir publicando en Hey U!";

// Borra una publicación de la red y avisa al autor (con opción de verificación)
export async function adminRemovePublicacion(input: {
  kind: "blynk" | "zyless" | "novedades";
  docId: ID; channelId?: ID; uid: ID; name?: string; text?: string; media?: string;
  label: string; motivo: string; data?: Record<string, unknown>;
}): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const revId = input.docId;
  const cleanData: Record<string, unknown> = { ...(input.data ?? {}) };
  for (const k of ["estado", "motivo", "restaurada"]) delete cleanData[k];
  await setDoc(doc(f.db, "revisiones", revId), {
    kind: input.kind, docId: input.docId, channelId: input.channelId ?? null,
    uid: input.uid, name: input.name ?? null, text: input.text ?? null, media: input.media ?? null,
    label: input.label, motivo: input.motivo, estado: "borrado",
    data: cleanData, createdAt: serverTimestamp(),
  });
  // 1) Quitar la publicación de la red (el archivo adjunto se conserva
  //    por si la verificación termina en restauración)
  try {
    if (input.kind === "blynk") {
      const cs = await getDocs(collection(f.db, "posts", input.docId, "comments"));
      for (const c of cs.docs.slice(0, 100)) { try { await deleteDoc(c.ref); } catch { /* */ } }
      await deleteDoc(doc(f.db, "posts", input.docId));
    } else if (input.kind === "novedades") {
      await deleteDoc(doc(f.db, "stories", input.docId));
    } else if (input.kind === "zyless" && input.channelId) {
      await deleteDoc(doc(f.db, "channels", input.channelId, "messages", input.docId));
    }
  } catch { /* ya no existe */ }
  // 2) Mensaje al autor desde el chat oficial de Hey U!
  if (input.uid && input.uid !== PLATFORM_UID) {
    const chatId = dmIdFor(input.uid, PLATFORM_UID);
    const preview = (input.text || input.label || "").slice(0, 140);
    const msgRef = await addDoc(collection(f.db, "chats", chatId, "messages"), {
      from: PLATFORM_UID, kind: "aviso", revId,
      label: input.label, motivo: input.motivo, text: preview,
      avisoEstado: "nuevo", at: serverTimestamp(),
    });
    await updateDoc(doc(f.db, "revisiones", revId), { avisoRef: { chatId, msgId: msgRef.id } });
    await setDoc(doc(f.db, "chats", chatId), {
      type: "dm", members: [input.uid, PLATFORM_UID],
      lastFrom: PLATFORM_UID, lastText: "Aviso de Hey U! sobre tu publicación", lastAt: serverTimestamp(),
    }, { merge: true });
  }
}

// Solicitudes de verificación pendientes (el autor pidió revisión)
export function subscribeVerificaciones(cb: (rows: RevisionDoc[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return resilientSubscribe((retry) => onSnapshot(
    query(collection(f.db, "revisiones"), where("estado", "==", "en_verificacion"), limit(100)),
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as RevisionDoc))),
    () => cb([]),
  ));
}

// El autor pide que revisen su publicación (botón del aviso):
// marca la revisión "en_verificacion" y actualiza su tarjeta del chat
export async function sendAvisoVerificacion(revId: ID, chatId?: ID, msgId?: ID): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "revisiones", revId), { estado: "en_verificacion" });
  if (chatId && msgId) {
    try { await updateDoc(doc(f.db, "chats", chatId, "messages", msgId), { avisoEstado: "en_verificacion" }); } catch { /* */ }
  }
}

// El autor marca el aviso como leído (acepta la decisión)
export async function markAvisoEntendido(chatId: ID, msgId: ID): Promise<void> {
  const f = fb(); if (!f) return;
  try { await updateDoc(doc(f.db, "chats", chatId, "messages", msgId), { avisoEstado: "entendido" }); } catch { /* */ }
}

// El dueño restaura la publicación tras la verificación
export async function adminRestoreRevision(rev: RevisionDoc): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  const data: any = { ...(rev.data ?? {}), restaurada: true };
  if (rev.kind === "blynk") {
    await setDoc(doc(f.db, "posts", rev.docId), data, { merge: true });
  } else if (rev.kind === "novedades") {
    await setDoc(doc(f.db, "stories", rev.docId), data, { merge: true });
  } else if (rev.kind === "zyless" && rev.channelId) {
    await setDoc(doc(f.db, "channels", rev.channelId, "messages", rev.docId), data, { merge: true });
  }
  await updateDoc(doc(f.db, "revisiones", rev.id), { estado: "restaurada" });
  if (rev.avisoRef) {
    try { await updateDoc(doc(f.db, "chats", rev.avisoRef.chatId, "messages", rev.avisoRef.msgId), { avisoEstado: "restaurada" }); } catch { /* */ }
  }
}

// El dueño confirma que la publicación se mantiene eliminada
export async function adminKeepDeleted(rev: RevisionDoc): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await updateDoc(doc(f.db, "revisiones", rev.id), { estado: "rechazada" });
  if (rev.avisoRef) {
    try { await updateDoc(doc(f.db, "chats", rev.avisoRef.chatId, "messages", rev.avisoRef.msgId), { avisoEstado: "rechazada" }); } catch { /* */ }
  }
  if (rev.media) {
    const { deleteMedia } = await import("./storage");
    void deleteMedia(rev.media);
  }
}

// ============================================================
// MUESTRAS DE LA COMUNIDAD · interruptor maestro del dueño.
// Encendidas: los visitantes ven ejemplos (animes de ShaamView,
// publicaciones, canales e historias de muestra). Apagadas: se
// ocultan para TODOS, ideal cuando ya hay usuarios reales.
// ============================================================
export function subscribeMuestrasOn(cb: (on: boolean) => void): () => void {
  const f = fb(); if (!f) { cb(true); return () => {}; }
  return onSnapshot(doc(f.db, "config", "muestras"),
    (snap) => cb((snap.data() as any)?.on !== false),
    () => cb(true));
}

export async function adminSetMuestrasOn(on: boolean): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await setDoc(doc(f.db, "config", "muestras"), { on, updatedAt: serverTimestamp() }, { merge: true });
}
