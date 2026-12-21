// ============================================================
// Paquete de stickers de Hey U! (SVG locales, sin costos)
// Se guardan como ruta estática en el mensaje ("/stickers/x.svg")
// y se muestran con MImg (pasa tal cual las http).
// ============================================================
export interface Sticker { id: string; label: string; url: string }

export const STICKERS: Sticker[] = [
  { id: "hola", label: "¡Hola!", url: "/stickers/hola.svg" },
  { id: "hey", label: "Hey U!", url: "/stickers/hey.svg" },
  { id: "reir", label: "JAJAJA", url: "/stickers/reir.svg" },
  { id: "amor", label: "Te quiero", url: "/stickers/amor.svg" },
  { id: "ok", label: "Va!", url: "/stickers/ok.svg" },
  { id: "ok2", label: "Perfecto", url: "/stickers/ok2.svg" },
  { id: "abrazo", label: "Abrazo", url: "/stickers/abrazo.svg" },
  { id: "feliz", label: "Feliz", url: "/stickers/feliz.svg" },
  { id: "fuego", label: "Fuego", url: "/stickers/fuego.svg" },
  { id: "flores", label: "Flores", url: "/stickers/flores.svg" },
  { id: "brindis", label: "¡Salud!", url: "/stickers/brindis.svg" },
  { id: "cafe", label: "Cafecito", url: "/stickers/cafe.svg" },
  { id: "pizza", label: "Pizza", url: "/stickers/pizza.svg" },
  { id: "musica", label: "Música", url: "/stickers/musica.svg" },
  { id: "fiesta", label: "Fiesta", url: "/stickers/fiesta.svg" },
  { id: "chao", label: "Chao", url: "/stickers/chao.svg" },
  { id: "triste", label: "Triste", url: "/stickers/triste.svg" },
  { id: "enojado", label: "Enojado", url: "/stickers/enojado.svg" },
  { id: "dormir", label: "Zzz", url: "/stickers/dormir.svg" },
  { id: "pensar", label: "Pensando", url: "/stickers/pensar.svg" },
  { id: "creer", label: "No lo creo", url: "/stickers/creer.svg" },
  { id: "wow", label: "¡Wow!", url: "/stickers/wow.svg" },
  { id: "jaja", label: "Jiji", url: "/stickers/jaja.svg" },
  { id: "star", label: "Estrella", url: "/stickers/star.svg" },
];
