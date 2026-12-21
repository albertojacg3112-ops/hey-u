// Utilidades y datos base de Hey U! (sin contenido de demo: la app arranca limpia)
import type { Prefs, Permissions, State } from "./types";

export const SEED_VERSION = 7;
export const APP_URL = "https://hey-u-wine.vercel.app";
export const ACCENTS: { name: string; value: string }[] = [
  { name: "Violeta", value: "#8b5cf6" },
  { name: "Rosa", value: "#ec4899" },
  { name: "Cian", value: "#22d3ee" },
  { name: "Verde", value: "#22c55e" },
  { name: "Naranja", value: "#f97316" },
  { name: "Cielo", value: "#3b82f6" },
  { name: "Lima", value: "#a3e635" },
];

// Paletas de avatar para contactos locales
export const GRADS: [string, string][] = [
  ["#8b5cf6", "#ec4899"],
  ["#22d3ee", "#8b5cf6"],
  ["#f97316", "#ec4899"],
  ["#22c55e", "#22d3ee"],
  ["#ec4899", "#f59e0b"],
  ["#6366f1", "#22d3ee"],
  ["#f43f5e", "#f97316"],
  ["#0ea5e9", "#6366f1"],
];

// Tonos de notificación (se reproducen con WebAudio)
export const TONES: { id: string; name: string; notes: number[] }[] = [
  { id: "clasico", name: "Clásico", notes: [880, 660] },
  { id: "dueto", name: "Dueto", notes: [523, 784, 659] },
  { id: "melodico", name: "Melódico", notes: [659, 880, 523, 784] },
  { id: "brillo", name: "Brillo", notes: [1318, 1568, 1046] },
  { id: "suave", name: "Suave", notes: [392, 523] },
  { id: "pulso", name: "Pulso", notes: [440, 440, 440] },
];

export const DEFAULT_PERMS: Permissions = {
  notifications: false, contacts: false, camera: false,
  microphone: false, photos: false, location: false,
};

export const DEFAULT_PREFS: Prefs = {
  theme: "violeta-noche", bubble: "default", textColor: "blanco",
  chatStyle: "moderno", wallpaper: "puntos", appIcon: "original", language: "es",
  toneMessages: "dueto", toneGroups: "clasico", toneCalls: "brillo",
  sounds: true, vibrate: true,
  dataSaver: false,
  autoDownloadPhotos: true, autoDownloadVideos: false, autoDownloadDocs: false,
  saveMedia: true,
  readReceipts: true, lastSeen: "contactos", photoPrivacy: "contactos",
  statusPrivacy: "contactos", whoAddsGroups: "contactos",
  silenceUnknownCalls: false, cameraEffects: true, temporaryMsgs: "off",
  restrictChats: false, ghostMode: false, closeFriends: [],
};

export const MIN = 60_000;

export function uid(prefix = ""): string {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0][0] ?? "U").toUpperCase();
  return ((parts[0][0] ?? "") + (parts[1][0] ?? "")).toUpperCase();
}

// Genera un avatar SVG (iniciales sobre degradado) como data URI
export function avatarUri(name: string, grad: [string, string]): string {
  const ini = initials(name);
  const [c1, c2] = grad;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><rect width='160' height='160' fill='url(#g)'/><text x='50%' y='50%' dy='.34em' text-anchor='middle' font-family='Arial, sans-serif' font-size='56' font-weight='700' fill='rgba(255,255,255,0.95)'>${ini}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export function gradCss(grad: [string, string]): string {
  return `linear-gradient(135deg, ${grad[0]}, ${grad[1]})`;
}

export function money(n: number): string {
  return "$" + n.toLocaleString("es-MX");
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(r).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtDayTime(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const diffDays = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 86_400_000);
  if (diffDays <= 0) return `${hh}:${mm}`;
  if (diffDays === 1) return "Ayer";
  return `${d.getDate()} ${d.toLocaleDateString("es-MX", { month: "short" }).replace(".", "")}`;
}

export function timeAgo(ts: number, now = Date.now()): string {
  const mins = Math.floor((now - ts) / MIN);
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  return new Date(ts).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

export function dayLabel(ts: number, now = Date.now()): string {
  const a = new Date(ts).setHours(0, 0, 0, 0);
  const b = new Date(now).setHours(0, 0, 0, 0);
  const diff = Math.round((b - a) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  return new Date(ts).toLocaleDateString("es-MX", { day: "numeric", month: "long" });
}

export function fileSizeStr(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ============ Estado inicial (limpio, sin demo) ============
export function seedState(): State {
  return {
    version: SEED_VERSION,
    onboarded: false,
    accent: "#8b5cf6",
    me: { name: "", handle: "tu", status: "Disponible en Hey U!", grad: ["#8b5cf6", "#ec4899"] },
    email: "",
    phone: "",
    verified: false,
    acceptedTerms: false,
    acceptedPrivacy: false,
    ageConfirmed: false,
    marketingOptIn: false,
    registeredAt: 0,
    tourDone: false,
    permissions: { ...DEFAULT_PERMS },
    prefs: { ...DEFAULT_PREFS },
    contacts: [],
    chats: [],
    stories: [],
    seenStories: [],
    posts: [],
    channels: [],
    calls: [],
    events: [],
    blocked: [],
    starred: [],
    parental: { enabled: false, pin: "", contentFilter: true, restrictedMode: false, screenLimitMin: 0, blockUnknown: false },
    salesCount: 0,
  };
}
