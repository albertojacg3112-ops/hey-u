// ============================================================
// ALMACENAMIENTO REAL DE HEY U! — 100 % FIRESTORE (PLAN GRATIS)
// Sin Firebase Storage: fotos, videos, notas de voz, archivos e
// imágenes de productos se guardan DENTRO de Firestore como
// base64 (documento único si es pequeño, por partes si es grande).
//
//  • Pequeño (≤ 550 KB):  media/{id} con campo "inline" (data URI)
//  • Grande:              media/{id} + media/{id}/chunks/{0..n}
//    (cada parte ≈ 700 KB de binario ≈ 933 KB en base64,
//     dentro del límite de 1 MiB por documento de Firestore)
//
// Las URLs que se guardan en mensajes/posts/productos son
// "heyu-media://{id}". Los componentes MImg / MVideo / MAudio /
// MFileLink (media-view.tsx) las descargan y las convierten en
// blob: para mostrarlas. http(s): y data: pasan sin cambios, así
// que el contenido antiguo sigue viéndose bien.
//
// Límites del plan gratuito de Firestore: 1 GiB almacenado,
// 50 000 lecturas/día, 20 000 escrituras/día, 10 GiB/mes de salida.
// ============================================================
"use client";
import { getFirestore, doc, setDoc, getDoc, deleteDoc, collection, serverTimestamp, type Firestore } from "firebase/firestore";
import { getApps, getApp } from "firebase/app";
import { fbConfigured } from "./firebase-config";

let _db: Firestore | null = null;

export function db(): Firestore | null {
  if (!fbConfigured || typeof window === "undefined") return null;
  if (!_db) {
    const app = getApps().length ? getApp() : undefined;
    if (!app) return null;
    _db = getFirestore(app);
  }
  return _db;
}

export const MEDIA_LIMITS = {
  photoMaxMB: 12,   // se comprime a ~500 KB antes de guardar
  videoMaxMB: 50,   // se guarda por partes en Firestore
  fileMaxMB: 25,
};

const CHUNK_BYTES = 700_000;       // binario por parte (≈ 933 KB en base64)
const INLINE_MAX_BYTES = 550_000;  // máximo para guardar directo como data URI

export const MEDIA_SCHEME = "heyu-media://";

export function isMediaRef(url?: string | null): boolean {
  return !!url && url.startsWith(MEDIA_SCHEME);
}

function mediaIdFrom(urlOrPath: string): string {
  return urlOrPath.startsWith(MEDIA_SCHEME)
    ? urlOrPath.slice(MEDIA_SCHEME.length)
    : urlOrPath.replace(/^\/?media\//, "");
}

// ---------- Compresión de imágenes (antes de guardar) ----------
export function compressImageFile(file: File, maxW = 1280, targetKB = 420): Promise<Blob> {
  return new Promise((resolve) => {
    if (!file.type.startsWith("image") || file.type === "image/gif") { resolve(file); return; }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.78;
      let out = dataUrlToBlob(c.toDataURL("image/jpeg", q));
      while (out.size > targetKB * 1024 && q > 0.3) {
        q -= 0.12;
        out = dataUrlToBlob(c.toDataURL("image/jpeg", q));
      }
      resolve(out.size < file.size ? out : file);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(",");
  const mime = head.match(/:(.*?);/)?.[1] ?? "image/jpeg";
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

// Miniatura para mostrar mientras/antes de subir (opcional)
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

function extFor(file: Blob, fallback?: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
    "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov",
    "audio/webm": "weba", "audio/mpeg": "mp3", "audio/mp4": "m4a",
    "application/pdf": "pdf", "text/plain": "txt",
  };
  const mime = (file as File).type ?? "";
  return map[mime] ?? (fallback?.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin");
}

// ---------- Base64 en trozos (evita desbordar la pila) ----------
function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + step)) as unknown as number[]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

// ---------- Miniatura (poster) para videos ----------
async function videoPoster(blob: Blob): Promise<string> {
  try {
    const url = URL.createObjectURL(blob);
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "metadata";
    v.src = url;
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error("load"));
      setTimeout(() => rej(new Error("timeout")), 4500);
    });
    v.currentTime = Math.min(0.4, (v.duration || 1) / 3);
    await new Promise<void>((res) => { v.onseeked = () => res(); setTimeout(res, 1600); });
    const c = document.createElement("canvas");
    const scale = Math.min(1, 640 / (v.videoWidth || 640));
    c.width = Math.round((v.videoWidth || 640) * scale);
    c.height = Math.round((v.videoHeight || 360) * scale);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return c.toDataURL("image/jpeg", 0.6);
  } catch { return ""; }
}

// ---------- Subida núcleo (Firestore) ----------
export interface UploadResult { url: string; path: string }

type Folder = "images" | "videos" | "files" | "products" | "profiles";

async function uploadCore(
  uid: string, blob: Blob, folder: Folder, name?: string,
  onProgress?: (pct: number) => void, isCancelled?: () => boolean, promo?: boolean,
): Promise<UploadResult> {
  const d = db();
  if (!d) throw new Error("Firestore no configurado");
  const bytes = await blobToBytes(blob);
  const mime = blob.type || "application/octet-stream";
  const id = doc(collection(d, "media")).id;
  const base: Record<string, unknown> = {
    owner: uid,
    folder,
    name: (name || "archivo").slice(0, 120),
    mime,
    size: bytes.length,
    createdAt: serverTimestamp(),
  };
  if (promo) base.promo = true; // subido por el dueño actuando como usuario de promoción

  if (bytes.length <= INLINE_MAX_BYTES) {
    // Pequeño: un solo documento con data URI
    await setDoc(doc(d, "media", id), {
      ...base,
      inline: `data:${mime};base64,${bytesToBase64(bytes)}`,
    });
    onProgress?.(100);
    return { url: MEDIA_SCHEME + id, path: `media/${id}` };
  }

  // Grande: documento padre + partes
  const chunks = Math.ceil(bytes.length / CHUNK_BYTES);
  await setDoc(doc(d, "media", id), { ...base, chunkCount: chunks });
  for (let i = 0; i < chunks; i++) {
    if (isCancelled?.()) throw new Error("Subida cancelada");
    const part = bytes.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
    const chunkData: Record<string, unknown> = { owner: uid, d: bytesToBase64(part) };
    if (promo) chunkData.promo = true;
    await setDoc(doc(d, "media", id, "chunks", String(i)), chunkData);
    onProgress?.(Math.round(((i + 1) / chunks) * 100));
  }
  return { url: MEDIA_SCHEME + id, path: `media/${id}` };
}

// ---------- Subidas ----------
export async function uploadBlob(uid: string, blob: Blob, folder: Folder, name?: string, promo?: boolean): Promise<UploadResult> {
  return uploadCore(uid, blob, folder, name, undefined, undefined, promo);
}

// Sube con progreso (0-100) y permite cancelar
export function uploadWithProgress(uid: string, blob: Blob, folder: Folder, name: string, onProgress?: (pct: number) => void, promo?: boolean): { promise: Promise<UploadResult>; cancel: () => void } {
  let cancelled = false;
  const promise = uploadCore(uid, blob, folder, name, onProgress, () => cancelled, promo);
  return { promise, cancel: () => { cancelled = true; } };
}

export async function deleteMedia(pathOrUrl: string): Promise<void> {
  const d = db();
  if (!d) return;
  // URLs antiguas de Firebase Storage: no se pueden borrar desde aquí
  if (!pathOrUrl.startsWith(MEDIA_SCHEME) && !/^\/?media\//.test(pathOrUrl)) return;
  const id = mediaIdFrom(pathOrUrl);
  try {
    const snap = await getDoc(doc(d, "media", id));
    const n = Number(snap.exists() ? (snap.data() as { chunkCount?: number }).chunkCount ?? 0 : 0);
    for (let i = 0; i < n; i++) {
      await deleteDoc(doc(d, "media", id, "chunks", String(i))).catch(() => {});
    }
    await deleteDoc(doc(d, "media", id)).catch(() => {});
  } catch { /* ya no existe */ }
}

// ---------- Flujo completo de medios (valida + comprime + guarda) ----------
export async function uploadMediaFile(uid: string, file: File, onProgress?: (pct: number) => void): Promise<{ kind: "image" | "video" | "file"; url: string; path: string }> {
  const limitMB = file.type.startsWith("image") ? MEDIA_LIMITS.photoMaxMB
    : file.type.startsWith("video") ? MEDIA_LIMITS.videoMaxMB
    : MEDIA_LIMITS.fileMaxMB;
  if (file.size > limitMB * 1024 * 1024) {
    throw new Error(`Archivo demasiado grande (máximo ${limitMB} MB)`);
  }
  if (file.type.startsWith("image")) {
    const blob = await compressImageFile(file);
    const res = await uploadCore(uid, blob, "images", file.name, onProgress);
    return { kind: "image", ...res };
  }
  if (file.type.startsWith("video")) {
    const poster = await videoPoster(file);
    const d = db();
    if (!d) throw new Error("Firestore no configurado");
    const res = await uploadCore(uid, file, "videos", file.name, onProgress);
    // Guarda la miniatura en el documento (mejor experiencia al abrir el feed)
    if (poster) setDoc(doc(d, "media", mediaIdFrom(res.url)), { poster }, { merge: true }).catch(() => {});
    return { kind: "video", ...res };
  }
  const res = await uploadCore(uid, file, "files", file.name, onProgress);
  return { kind: "file", ...res };
}

// Sube un blob de video/audio grabado en la app (MediaRecorder)
export async function uploadRecordedBlob(uid: string, blob: Blob, kind: "video" | "audio"): Promise<string> {
  const res = await uploadCore(uid, blob, kind === "video" ? "videos" : "files", undefined);
  return res.url;
}

// ============================================================
// DESCARGA / RESOLUCIÓN (para MImg, MVideo, MAudio, MFileLink)
// ============================================================
interface MediaMeta { mime?: string; name?: string; size?: number; poster?: string }

const _cache = new Map<string, string>();          // id → blob: URL ya creado
const _metaCache = new Map<string, MediaMeta>();
const _pending = new Map<string, Promise<string>>(); // descargas en curso
const _listeners = new Map<string, Set<() => void>>();

export function getMediaMeta(url: string): MediaMeta | undefined {
  return isMediaRef(url) ? _metaCache.get(mediaIdFrom(url)) : undefined;
}

// Aviso a los componentes cuando el blob queda listo (o en error)
export function subscribeMedia(url: string, cb: () => void): () => void {
  if (!isMediaRef(url)) return () => {};
  const id = mediaIdFrom(url);
  let set = _listeners.get(id);
  if (!set) { set = new Set(); _listeners.set(id, set); }
  set.add(cb);
  return () => { set!.delete(cb); if (set!.size === 0) _listeners.delete(id); };
}

function notify(id: string) {
  _listeners.get(id)?.forEach((fn) => { try { fn(); } catch { /* noop */ } });
}

// Devuelve una URL lista para <img src>/<video src>: pasa tal cual
// http(s): y data:; descarga de Firestore los "heyu-media://".
export async function resolveMediaUrl(url: string): Promise<string> {
  if (!isMediaRef(url)) return url;
  const id = mediaIdFrom(url);
  const hit = _cache.get(id);
  if (hit) return hit;
  const running = _pending.get(id);
  if (running) return running;
  const task = (async () => {
    const d = db();
    if (!d) throw new Error("Firestore no configurado");
    const snap = await getDoc(doc(d, "media", id));
    if (!snap.exists()) throw new Error("Medio no encontrado");
    const data = snap.data() as { inline?: string; chunkCount?: number; mime?: string; name?: string; size?: number; poster?: string };
    _metaCache.set(id, { mime: data.mime, name: data.name, size: data.size, poster: data.poster });

    let bytes: Uint8Array;
    if (data.inline) {
      bytes = base64ToBytes(String(data.inline).split(",")[1] ?? "");
    } else {
      const n = Math.max(0, Number(data.chunkCount) || 0);
      if (n === 0) throw new Error("Medio vacío");
      const parts = new Array<Uint8Array>(n);
      // Descarga las partes en tandas paralelas de 8 (rápido y ligero)
      for (let start = 0; start < n; start += 8) {
        const group = Array.from({ length: Math.min(8, n - start) }, (_, k) => start + k);
        const results = await Promise.all(group.map(async (i) => {
          const cs = await getDoc(doc(d, "media", id, "chunks", String(i)));
          if (!cs.exists()) throw new Error("Parte faltante del archivo");
          return base64ToBytes(String((cs.data() as { d?: string }).d ?? ""));
        }));
        results.forEach((p, k) => { parts[start + k] = p; });
      }
      const total = parts.reduce((s, p) => s + (p?.length ?? 0), 0);
      bytes = new Uint8Array(total);
      let off = 0;
      for (const p of parts) { if (p) { bytes.set(p, off); off += p.length; } }
    }
    const objUrl = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: data.mime || "application/octet-stream" }));
    _cache.set(id, objUrl);
    _pending.delete(id);
    notify(id);
    return objUrl;
  })();
  _pending.set(id, task);
  task.catch(() => { _pending.delete(id); notify(id); });
  return task;
}
