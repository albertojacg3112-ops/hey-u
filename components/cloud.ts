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
import { FIREBASE_CONFIG, PHONE_HASH_SALT, PHONE_ENABLED, fbConfigured, USE_EMULATOR } from "./firebase-config";
import { uid as localUid } from "./data";
import type { Channel, Chat, Contact, ID, Message, Post, Story, StoryItem } from "./types";

// ---------- Inicialización perezosa ----------
let _auth: Auth | null = null;
let _db: Firestore | null = null;

export function fb(): { auth: Auth; db: Firestore } | null {
  if (!fbConfigured || typeof window === "undefined") return null;
  if (!_auth) {
    try {
      const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
      _auth = getAuth(app);
      _db = getFirestore(app);
      if (USE_EMULATOR) {
        // Laboratorio local: usa los emuladores de Firebase (no toca la nube real)
        connectAuthEmulator(_auth, "http://localhost:9099");
        connectFirestoreEmulator(_db, "localhost", 8080);
      }
    } catch {
      // Si la nube no puede iniciar en este dispositivo (almacenamiento dañado,
      // navegador muy viejo, IndexedDB bloqueado...), la app NO se cae:
      // sigue abriendo en modo invitado y la nube se reintentará luego.
      _auth = null;
      _db = null;
      return null;
    }
  }
  return { auth: _auth!, db: _db! };
}

export function phoneReady(): boolean {
  return fbConfigured && PHONE_ENABLED;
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
  try {
    const f = fb();
    if (!f) { cb(null); return () => {}; }
    return onAuthStateChanged(f.auth, (u) => {
      cb(u ? { uid: u.uid, email: u.email ?? undefined, phone: u.phoneNumber ?? undefined } : null);
    });
  } catch {
    // Nunca dejar que un error de la nube tire la app completa al arrancar.
    cb(null);
    return () => {};
  }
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
  const f = fb(); if (!f) { cb([]); return () => {}; }
  return onSnapshot(collection(f.db, "users", myUid, "contacts"), (snap) => {
    cb(snap.docs.map((d) => toContact({ uid: d.id, ...d.data() })));
  }, () => cb([]));
}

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
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "chats"), where("members", "array-contains", myUid));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => chatFromDoc(d.id, d.data(), myUid));
    list.sort((a: Chat, b: Chat) => (b.lastTime ?? 0) - (a.lastTime ?? 0));
    cb(list);
  }, () => cb([]));
}

function msgFromDoc(id: string, d: any): Message {
  return {
    id,
    from: d.from,
    kind: d.kind ?? "text",
    text: d.text,
    media: d.media,
    time: tsMillis(d.at) || Date.now(),
    expiresAt: tsMillis(d.expiresAt) || undefined,
    reaction: d.reaction,
    status: "read",
  } as Message;
}

export function subscribeMessages(chatId: ID, cb: (msgs: Message[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "chats", chatId, "messages"), orderBy("at", "desc"), limit(120));
  return onSnapshot(q, (snap) => {
    const msgs = snap.docs.map((d) => msgFromDoc(d.id, d.data())).reverse();
    const now = Date.now();
    cb(msgs.filter((m: Message) => !m.expiresAt || m.expiresAt > now));
  }, () => cb([]));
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
  await setDoc(doc(f.db, "chats", chat.id), {
    type: chat.type,
    members,
    name: chat.name ?? null,
    lastFrom: myUid,
    lastText: msg.text ?? (msg.kind === "image" ? "Foto" : "Mensaje"),
    lastAt: serverTimestamp(),
  }, { merge: true });
  const ttl = TTL_HOURS[temporaryMsgs] ?? 0;
  const at = new Date();
  const data: any = { from: myUid, kind: msg.kind ?? "text", at };
  if (msg.text) data.text = msg.text;
  if (msg.media) data.media = msg.media;
  if (ttl > 0) data.expiresAt = new Date(at.getTime() + ttl * 3_600_000);
  await addDoc(collection(f.db, "chats", chat.id, "messages"), data);
  // Los DM crean amistad mutua
  if (chat.type === "dm") {
    for (const other of chat.members) await linkFriends(myUid, other);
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
    time: tsMillis(d.at),
  } as Post;
}

export function subscribePosts(myUid: ID, cb: (posts: Post[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "posts"), orderBy("at", "desc"), limit(80));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => postFromDoc(d.id, d.data(), myUid)));
  }, () => cb([]));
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
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "posts", postId, "comments"), orderBy("at", "asc"));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({
      id: d.id, userId: d.data().uid, userName: d.data().name ?? "", userGrad: d.data().grad,
      text: d.data().text ?? "", time: tsMillis(d.data().at),
    })));
  }, () => cb([]));
}

export async function addCommentCloud(postId: ID, myUid: ID, name: string, grad: [string, string], text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await addDoc(collection(f.db, "posts", postId, "comments"), { uid: myUid, name, grad, text, at: serverTimestamp() });
  await updateDoc(doc(f.db, "posts", postId), { commentsCount: increment(1) });
}

// ---------- Historias (24 h) ----------
function storyItemFromDoc(id: string, d: any): StoryItem {
  return { id, kind: d.kind ?? "text", src: d.media, text: d.text, bg: d.bg, time: tsMillis(d.at), seen: false };
}

export function subscribeStories(cb: (stories: Story[]) => void): () => void {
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
  }, () => cb([]));
}

export async function addStoryCloud(myUid: ID, name: string, grad: [string, string], item: { kind: "text" | "image"; src?: string; text?: string; bg?: string }): Promise<void> {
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
    posts: [],
  } as Channel;
}

export function subscribeChannels(myUid: ID, cb: (channels: Channel[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "channels"), orderBy("createdAt", "desc"), limit(60));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => channelFromDoc(d.id, d.data(), myUid)));
  }, () => cb([]));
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

export function subscribeChannelMessages(channelId: ID, cb: (msgs: any[]) => void): () => void {
  const f = fb(); if (!f) { cb([]); return () => {}; }
  const q = query(collection(f.db, "channels", channelId, "messages"), orderBy("at", "desc"), limit(80));
  return onSnapshot(q, (snap) => {
    cb(snap.docs.map((d) => ({
      id: d.id, uid: d.data().uid, name: d.data().name ?? "", grad: d.data().grad,
      text: d.data().text ?? "", time: tsMillis(d.data().at),
    })).reverse());
  }, () => cb([]));
}

export async function postToChannelCloud(channelId: ID, myUid: ID, name: string, grad: [string, string], text: string): Promise<void> {
  const f = fb(); if (!f) throw new Error("Sin conexión");
  await addDoc(collection(f.db, "channels", channelId, "messages"), { uid: myUid, name, grad, text, at: serverTimestamp() });
}
