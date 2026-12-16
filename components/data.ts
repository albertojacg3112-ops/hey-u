// Datos semilla y utilidades de Hey U!
import type { Contact, Chat, Post, Channel, CallRecord, State, Story, Prefs, Permissions, EventItem, DeviceItem, ConnectedApp, AdItem } from "./types";

export const SEED_VERSION = 4;
export const APP_URL = "https://heyu-x0pb.zai-ai.site";
export const ACCENTS: { name: string; value: string }[] = [
  { name: "Violeta", value: "#8b5cf6" },
  { name: "Rosa", value: "#ec4899" },
  { name: "Cian", value: "#22d3ee" },
  { name: "Verde", value: "#22c55e" },
  { name: "Naranja", value: "#f97316" },
  { name: "Cielo", value: "#3b82f6" },
  { name: "Lima", value: "#a3e635" },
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

export function defaultStateExtras() {
  return {
    phone: "", verified: false, acceptedTerms: false, acceptedPrivacy: false,
    ageConfirmed: false, registeredAt: 0,
    permissions: { ...DEFAULT_PERMS },
    prefs: { ...DEFAULT_PREFS, bubble: "default" } as Prefs,
    events: [] as EventItem[],
    devices: [] as DeviceItem[],
    connectedApps: [] as ConnectedApp[],
    blocked: [] as string[],
    starred: [] as { chatId: string; msgId: string; text: string; time: number }[],
    parental: { enabled: false, pin: "", contentFilter: true, restrictedMode: false, screenLimitMin: 0, blockUnknown: false },
    apiKey: "huk_live_" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12),
    apiCalls: 0,
  };
}

const MIN = 60_000;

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

// ===================== Datos semilla =====================

const G = {
  violet: ["#8b5cf6", "#ec4899"] as [string, string],
  cyan: ["#22d3ee", "#8b5cf6"] as [string, string],
  orange: ["#f97316", "#ec4899"] as [string, string],
  green: ["#22c55e", "#22d3ee"] as [string, string],
  pink: ["#ec4899", "#f59e0b"] as [string, string],
  indigo: ["#6366f1", "#22d3ee"] as [string, string],
};

export function seedState(): State {
  const now = Date.now();
  const t = (minAgo: number) => now - minAgo * MIN;

  const contacts: Contact[] = [
    { id: "val", name: "Valentina Ríos", handle: "@valerios", phone: "+52 55 1020 3040", grad: G.violet, bio: "Diseñadora y creadora de contenido", online: true, lastSeenMin: 0, onHeyU: true },
    { id: "die", name: "Diego Martínez", handle: "@diemart", phone: "+52 55 2233 4455", grad: G.cyan, bio: "Skater y gamer de corazón", online: false, lastSeenMin: 25, onHeyU: true },
    { id: "sof", name: "Sofía Cruz", handle: "@soficruz", phone: "+52 33 1234 5678", grad: G.pink, bio: "Melómana y muy platicadora", online: true, lastSeenMin: 0, onHeyU: true },
    { id: "mat", name: "Mateo Torres", handle: "@mateot", phone: "+52 81 4455 6677", grad: G.green, bio: "Estudiante de medicina", online: false, lastSeenMin: 120, onHeyU: true },
    { id: "ana", name: "Ana Vega", handle: "@anavega", phone: "+52 55 7788 9900", grad: G.orange, bio: "Emprendedora, ventas por catálogo", online: false, lastSeenMin: 40, onHeyU: true },
    { id: "lui", name: "Luis Herrera", handle: "@luish", phone: "+52 22 3344 5566", grad: G.indigo, bio: "Fotógrafo de calle", online: true, lastSeenMin: 0, onHeyU: true },
    // Contactos del móvil que todavía no tienen Hey U! (se pueden invitar por SMS)
    { id: "bru", name: "Bruno Vargas", handle: "Móvil", phone: "+52 55 8877 6655", grad: ["#f43f5e", "#f97316"], bio: "Contacto de tu móvil", online: false, lastSeenMin: 9999, onHeyU: false },
    { id: "pap", name: "Papá", handle: "Móvil", phone: "+52 55 1100 2200", grad: ["#0ea5e9", "#6366f1"], bio: "Contacto de tu móvil", online: false, lastSeenMin: 9999, onHeyU: false },
    // Perfiles para Descubrir (se convierten en contactos al hacer match)
    { id: "cam", name: "Camila Núñez", handle: "@caminunez", grad: G.violet, bio: "Amo el arte y el café de especialidad", distanceKm: 1.2, interests: ["Arte", "Café", "Diseño"], photo: "/seed/face-1.png", onHeyU: true },
    { id: "seb", name: "Sebastián Ruiz", handle: "@sebruiz", grad: G.cyan, bio: "Skate, gaming y buen rollo", distanceKm: 2.4, interests: ["Skate", "Gaming", "Rock"], photo: "/seed/face-2.png", onHeyU: true },
    { id: "ren", name: "Renata López", handle: "@renalop", grad: G.pink, bio: "Vivir la música en vivo", distanceKm: 0.7, interests: ["Música", "Conciertos", "Noche"], photo: "/seed/face-3.png", onHeyU: true },
    { id: "ian", name: "Ian Castillo", handle: "@iancastillo", grad: G.green, bio: "Fitness, cine y viajes", distanceKm: 3.1, interests: ["Fitness", "Cine", "Viajar"], photo: "/seed/face-4.png", onHeyU: true },
  ];

  const chats: Chat[] = [
    {
      id: "c-val", type: "dm", members: ["val"], unread: 2,
      messages: [
        { id: "m1", from: "val", kind: "text", text: "Oye, ¿ya viste el flyer del rooftop de hoy?", time: t(185), status: "read" },
        { id: "m2", from: "me", kind: "text", text: "Sí, ¿a qué hora piensan llegar?", time: t(180), status: "read" },
        { id: "m3", from: "val", kind: "text", text: "Tipo 9. Diego va temprano a apartar lugar", time: t(178), status: "read" },
        { id: "m4", from: "val", kind: "text", text: "¿Vas a llevar la cámara? Quiero fotos para mi estado", time: t(14), status: "delivered" },
        { id: "m5", from: "val", kind: "text", text: "Pásale al grupo y ahí nos ponemos de acuerdo", time: t(12), status: "delivered" },
      ],
    },
    {
      id: "c-roof", type: "group", name: "Los del Rooftop", members: ["val", "die", "sof"], unread: 3,
      messages: [
        { id: "g1", from: "die", kind: "text", text: "Rooftop confirmado para hoy 9pm, ya aparté mesa", time: t(130), status: "read" },
        { id: "g2", from: "sof", kind: "text", text: "Perfecto, yo llego un poco tarde pero voy", time: t(128), status: "read" },
        { id: "g3", from: "sof", kind: "location", loc: { label: "Rumbo al rooftop", lat: 19.4326, lng: -99.1332, live: { minutes: 60, startedAt: t(127) } }, time: t(127), status: "read" },
        { id: "g4", from: "val", kind: "text", text: "Yo llevo el postre. ¿Alguien trae hielo?", time: t(15), status: "delivered" },
        { id: "g5", from: "die", kind: "text", text: "Yo pido el hielo en la esquina, llego directo", time: t(9), status: "delivered" },
      ],
    },
    {
      id: "c-ana", type: "dm", members: ["ana"], unread: 0,
      messages: [
        { id: "a1", from: "ana", kind: "text", text: "Hola, vi que andabas buscando audífonos nuevos", time: t(500), status: "read" },
        { id: "a2", from: "ana", kind: "product", product: { id: "hp-air", title: "Audífonos HeyU Air Pro", price: 1499, image: "/seed/prod-headphones.png" }, time: t(499), status: "read" },
        { id: "a3", from: "me", kind: "text", text: "Se ven geniales, ¿tienen garantía?", time: t(480), status: "read" },
        { id: "a4", from: "ana", kind: "text", text: "Un año por defecto y 30 días de devolución. Te los puedo apartar", time: t(475), status: "read" },
      ],
    },
    {
      id: "c-lui", type: "dm", members: ["lui"], unread: 0,
      messages: [
        { id: "l1", from: "lui", kind: "text", text: "Te mando la foto del concierto que edité", time: t(2000), status: "read" },
        { id: "l2", from: "lui", kind: "image", media: "/seed/feed-concert.png", time: t(1999), status: "read" },
        { id: "l3", from: "me", kind: "text", text: "Quedó brutal, ¿la subo al feed?", time: t(1990), status: "read" },
        { id: "l4", from: "lui", kind: "text", text: "Dale, etiquétame", time: t(1985), status: "read" },
        { id: "l5", from: "lui", kind: "link", link: { url: "https://heyu.social/luis/galeria/noche-neon", title: "Galería: Noche Neón", desc: "12 fotos editadas del concierto de Los Neon" }, time: t(1980), status: "read" },
      ],
    },
    {
      id: "c-sof", type: "dm", members: ["sof"], unread: 1,
      messages: [
        { id: "s1", from: "sof", kind: "text", text: "¿Ya compraste los boletos del concierto?", time: t(400), status: "read" },
        { id: "s2", from: "me", kind: "text", text: "Todavía, ¿me ayudas a escoger zona?", time: t(395), status: "read" },
        { id: "s3", from: "sof", kind: "text", text: "Claro, mándame la lista de precios", time: t(392), status: "read" },
        { id: "s4", from: "sof", kind: "text", text: "La zona B es la que tiene mejor vista, te la recomiendo", time: t(30), status: "delivered" },
      ],
    },
    {
      id: "c-fut", type: "group", name: "Futboleros", members: ["die", "mat", "lui"], unread: 1,
      messages: [
        { id: "f1", from: "mat", kind: "text", text: "Confirmado el partido del sábado a las 6pm en la cancha 7", time: t(3000), status: "read" },
        { id: "f2", from: "die", kind: "text", text: "Yo voy, llevo balón nuevo", time: t(2995), status: "read" },
        { id: "f3", from: "mat", kind: "text", text: "Faltan dos por confirmar, apúntense", time: t(60), status: "delivered" },
      ],
    },
    {
      id: "c-die", type: "dm", members: ["die"], unread: 0,
      messages: [
        { id: "d1", from: "die", kind: "text", text: "¿Ya probaste los canales de videos de Hey U? Están pasando los highlights del festival", time: t(1500), status: "read" },
        { id: "d2", from: "me", kind: "text", text: "Van a ser mi nueva obsesión", time: t(1490), status: "read" },
        { id: "d3", from: "die", kind: "text", text: "El de HeyU Viral está subiendo el resumen del concierto de Los Neon", time: t(1400), status: "read" },
      ],
    },
    {
      id: "c-mat", type: "dm", members: ["mat"], unread: 0,
      messages: [
        { id: "mt1", from: "mat", kind: "text", text: "Buenas, ¿cómo va todo?", time: t(4300), status: "read" },
        { id: "mt2", from: "me", kind: "text", text: "Todo bien por aquí, con muchos planes este fin", time: t(4280), status: "read" },
        { id: "mt3", from: "mat", kind: "text", text: "Cuéntame luego, me Late que sí", time: t(4270), status: "read" },
      ],
    },
  ];

  const stories: Story[] = [
    { userId: "val", items: [{ id: "st1", kind: "image", src: "/seed/story-hike.png", text: "", time: t(190) }] },
    { userId: "sof", items: [
      { id: "st2", kind: "image", src: "/seed/story-puppy.png", text: "", time: t(300) },
      { id: "st3", kind: "text", text: "Hoy: Los Neon en el Foro Indie, 9pm. Ahí nos vemos", bg: "linear-gradient(135deg,#8b5cf6,#ec4899)", time: t(45) },
    ] },
    { userId: "die", items: [{ id: "st4", kind: "text", text: "Buscando team para el torneo del viernes, quién se apunta", bg: "linear-gradient(135deg,#22d3ee,#8b5cf6)", time: t(80) }] },
  ];

  const posts: Post[] = [
    {
      id: "p1", userId: "val", text: "Ayer con la banda en el rooftop. La ciudad se ve increíble al atardecer.",
      media: "/seed/feed-rooftop.png", mediaKind: "image", likes: 128, likedByMe: false, time: t(700),
      comments: [
        { id: "pc1", userId: "die", text: "Las mejores noches siempre son las del rooftop", time: t(650) },
        { id: "pc2", userId: "sof", text: "La próxima soy fija", time: t(600) },
      ],
    },
    {
      id: "p2", userId: "lui", text: "El setup de luces de Los Neon anoche. Brutal.",
      media: "/seed/feed-concert.png", mediaKind: "image", likes: 342, likedByMe: true, time: t(500),
      comments: [{ id: "pc3", userId: "sof", text: "Yo estaba en la fila 3, se escuchó increíble", time: t(450) }],
    },
    {
      id: "p3", userId: "ana", text: "Nueva colección de audífonos en el HeyStore. Los primeros 20 pedidos tienen 15 por ciento de descuento. Pásense al canal oficial.",
      likes: 56, likedByMe: false, time: t(240), comments: [],
    },
  ];

  const channels: Channel[] = [
    {
      id: "ch-store", name: "HeyStore Oficial", kind: "sales", grad: G.violet, members: 12480, verified: true, joined: true,
      description: "Gadgets y accesorios con envío a todo México. Precios en pesos mexicanos.",
      products: [
        { id: "hp-air", title: "Audífonos HeyU Air Pro", price: 1499, image: "/seed/prod-headphones.png", desc: "Cancelación activa de ruido, 40 horas de batería y estuche con carga rápida.", stock: 12 },
        { id: "sn-neon", title: "Sneakers Neon Run", price: 2399, image: "/seed/prod-sneakers.png", desc: "Edición limitada de 500 pares. Suela lumínica y malla respirable.", stock: 8 },
      ],
      posts: [{ id: "chp1", userId: "ch-store", text: "Nuevo inventario de Air Pro disponible. Envío gratis a partir de $999.", time: t(320) }],
    },
    {
      id: "ch-viral", name: "HeyU Viral", kind: "video", grad: G.cyan, members: 89200, verified: true, joined: true,
      description: "Los videos más virales de la comunidad Hey U.",
      videos: [
        { id: "v1", title: "Así se hizo el reto del rooftop", thumb: "/seed/feed-rooftop.png", views: "1.2 M", duration: "3:42", time: t(500) },
        { id: "v2", title: "Top 5 tacos de la Ciudad de México", thumb: "/seed/feed-tacos.png", views: "850 K", duration: "5:18", time: t(900) },
        { id: "v3", title: "El concierto de Los Neon desde adentro", thumb: "/seed/feed-concert.png", views: "2.3 M", duration: "2:05", time: t(1400) },
      ],
    },
    {
      id: "ch-tech", name: "TechDeals MX", kind: "sales", grad: G.indigo, members: 5230, joined: false,
      description: "Ofertas diarias de tecnología verificadas por la comunidad.",
      products: [
        { id: "hp-grip", title: "Sneakers Urban Grip", price: 1899, image: "/seed/prod-sneakers.png", desc: "Agarre urbano, ideales para skate y uso diario.", stock: 20 },
      ],
    },
    {
      id: "ch-cocina", name: "Cocina Express", kind: "video", grad: G.orange, members: 15800, joined: false,
      description: "Recetas rápidas listas en menos de 10 minutos.",
      videos: [
        { id: "v4", title: "Tacos exprés en 7 minutos", thumb: "/seed/feed-tacos.png", views: "320 K", duration: "7:02", time: t(700) },
      ],
    },
  ];

  const calls: CallRecord[] = [
    { id: "cr1", peerId: "val", peerKind: "contact", kind: "video", direction: "out", missed: false, time: t(1500), durationSec: 845 },
    { id: "cr2", peerId: "c-roof", peerKind: "group", kind: "video", direction: "in", missed: false, time: t(1000), durationSec: 1980 },
    { id: "cr3", peerId: "die", peerKind: "contact", kind: "audio", direction: "in", missed: true, time: t(400), durationSec: 0 },
    { id: "cr4", peerId: "sof", peerKind: "contact", kind: "audio", direction: "out", missed: false, time: t(4300), durationSec: 312 },
  ];

  const tomorrow = new Date(now + 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const events: EventItem[] = [
    {
      id: "ev-roof", title: "Rooftop con la banda", date: iso(tomorrow), time: "21:00",
      place: "Terraza La Neveria, Roma Norte", invited: ["val", "die", "sof"], going: ["val", "die"], createdBy: "me",
    },
    {
      id: "ev-fut", title: "Partido del sábado", date: iso(new Date(now + 3 * 86_400_000)), time: "18:00",
      place: "Cancha 7 · Deportivo Huamantla", invited: ["die", "mat", "lui"], going: ["mat"], createdBy: "mat",
    },
  ];

  const devices: DeviceItem[] = [
    { id: "dv-1", name: "Hey U! en este celular", platform: "App Android · Chrome 130", location: "Ciudad de México, MX", lastActive: "Activa ahora", current: true },
  ];

  const connectedApps: ConnectedApp[] = [
    { id: "ca-meli", name: "Mercado Libre", category: "Marketplace", color: "#ffe600", enabled: false, perms: "Publicar productos del HeyStore y recibir pedidos" },
    { id: "ca-shop", name: "Shopify", category: "E-commerce", color: "#95bf47", enabled: false, perms: "Sincronizar catálogo y pedidos con tus canales" },
    { id: "ca-ig", name: "Instagram Shop", category: "Marketplace", color: "#e1306c", enabled: false, perms: "Compartir tus productos en tus estados" },
    { id: "ca-ttk", name: "TikTok Shop", category: "Marketplace", color: "#010101", enabled: false, perms: "Vender en tus videos del canal" },
    { id: "ca-zap", name: "Zapier", category: "Automatización", color: "#ff4f00", enabled: false, perms: "Conectar Hey U! con 6,000 apps" },
    { id: "ca-disc", name: "Bots de Discord", category: "Comunidad", color: "#5865f2", enabled: false, perms: "Notificaciones de canales en tu servidor" },
  ];

  // Publicidad que aparece entre las publicaciones del feed (monetización)
  const ads: AdItem[] = [
    {
      id: "ad-neon", brand: "Los Neon Oficial", title: "Gira Neon Nights 2026",
      body: "Boletos desde $450. Preventa exclusiva para la comunidad Hey U! con el código HEYU25.",
      cta: "Conseguir boletos", image: "/seed/feed-concert.png", color: "#8b5cf6",
    },
    {
      id: "ad-tacos", brand: "El Callejón del Taco", title: "2x1 en tacos todas las noches",
      body: "Abierto de 6pm a 3am a dos calles del Foro Indie. Pide a domicilio por chat.",
      cta: "Pedir ahora", image: "/seed/feed-tacos.png", color: "#f97316",
    },
    {
      id: "ad-air", brand: "HeyStore", title: "Audífonos Air Pro de oferta",
      body: "15 por ciento de descuento esta semana. Envío gratis a todo México.",
      cta: "Ver en HeyStore", image: "/seed/prod-headphones.png", color: "#22d3ee",
    },
    {
      id: "ad-snk", brand: "Urban Grip", title: "Nueva colección de sneakers",
      body: "Edición limitada para skate. Los primeros 100 pedidos traen stickers gratis.",
      cta: "Comprar", image: "/seed/prod-sneakers.png", color: "#22c55e",
    },
  ];

  return {
    version: SEED_VERSION,
    onboarded: false,
    accent: "#8b5cf6",
    me: { name: "", handle: "@tu", status: "Disponible en Hey U!", grad: G.violet },
    ...defaultStateExtras(),
    events, devices, connectedApps,
    contacts, chats, stories, seenStories: [], posts, channels, calls, ads,
    likedProfiles: [], passedProfiles: [],
    orders: [],
  };
}

// ============ Respuestas automáticas (demo) ============
export const REPLIES: Record<string, string[]> = {
  val: ["Jajaja sí, total", "Órale, ¿en serio?", "Va, nos vemos ahí", "Te mando fotos en un rato", "¿Y a qué horas nos vemos?", "Esa idea me encanta"],
  die: ["Jaja qué pro", "Va, ahí nos vemos", "¿Vas al plan del viernes?", "Ese playlist está buenísimo", "Simón, cuenta conmigo"],
  sof: ["Me encanta la idea", "Ay sí, ya quiero", "¿Llevo el bluetooth?", "Esa canción me tiene enganchada", "Va, yo confirmo a la banda"],
  mat: ["Simón, va", "Va que va", "¿Ya comiste?", "Buenas noches crack", "Yo me apunto"],
  ana: ["Claro que sí", "Te mando los precios en un momento", "Hoy hay envío gratis si pides antes de las 6", "Gracias por tu interés", "Cualquier duda por aquí ando"],
  lui: ["Va", "La edición quedó fina", "Te paso los ajustes luego", "Con gusto", "La próxima sesión te invito"],
};
export const GENERIC_REPLIES = ["Hey, qué bueno conectarnos", "Cuéntame más", "Jajaja sí", "Va, suena bien", "Me late tu plan", "¿De dónde me escribes?"];
