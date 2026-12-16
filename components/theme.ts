// Sistema de temas y personalización de Hey U!
// Combina colores de la app, globos de chat, texto, fondos y sonidos.
import type { Prefs } from "./types";
import { TONES } from "./data";

export interface ThemeDef {
  id: string;
  name: string;
  dark: boolean;
  vars: { bg: string; surface: string; surface2: string; line: string; ink: string; dim: string; accent: string; accent2: string };
}

// 6 combinaciones de colores de la app (apariencia)
export const THEMES: ThemeDef[] = [
  {
    id: "azul-blanco", name: "Azul / Blanco", dark: false,
    vars: { bg: "#eef4fb", surface: "#ffffff", surface2: "#e3edf8", line: "rgba(15,35,70,0.10)", ink: "#12233f", dim: "#5d7191", accent: "#1d7fe8", accent2: "#12b3c7" },
  },
  {
    id: "negro-dorado", name: "Negro / Dorado", dark: true,
    vars: { bg: "#0c0b08", surface: "#171410", surface2: "#211d14", line: "rgba(255,214,110,0.14)", ink: "#f7f0dd", dim: "#a39370", accent: "#d8ab3c", accent2: "#f2cd6e" },
  },
  {
    id: "naranja-verde", name: "Naranja / Verde", dark: true,
    vars: { bg: "#11150d", surface: "#1a2214", surface2: "#24301c", line: "rgba(255,255,255,0.10)", ink: "#f3f7ec", dim: "#9aa88d", accent: "#f97316", accent2: "#22c55e" },
  },
  {
    id: "verde-blanco", name: "Verde / Blanco", dark: false,
    vars: { bg: "#effaf2", surface: "#ffffff", surface2: "#e0f2e5", line: "rgba(10,60,30,0.10)", ink: "#0f2b1c", dim: "#5d7f6c", accent: "#17a34a", accent2: "#0fbfa4" },
  },
  {
    id: "verde-azul", name: "Verde / Azul", dark: true,
    vars: { bg: "#091216", surface: "#0f1e26", surface2: "#162a34", line: "rgba(255,255,255,0.10)", ink: "#ecf6f9", dim: "#8ba8b5", accent: "#22c55e", accent2: "#0ea5e9" },
  },
  {
    id: "azul-rojo", name: "Azul / Rojo", dark: true,
    vars: { bg: "#0c0e1a", surface: "#141829", surface2: "#1e2439", line: "rgba(255,255,255,0.10)", ink: "#eef1fb", dim: "#98a0bd", accent: "#3b82f6", accent2: "#ef4444" },
  },
  // Tema clásico de la app (por defecto)
  {
    id: "violeta-noche", name: "Violeta Noche (clásico)", dark: true,
    vars: { bg: "#0b0b16", surface: "#14142a", surface2: "#1d1d3a", line: "rgba(255,255,255,0.09)", ink: "#f4f4fb", dim: "#9d9db6", accent: "#8b5cf6", accent2: "#ec4899" },
  },
];

// 8 colores de globos de chat
export const BUBBLES: { id: string; name: string; color: string }[] = [
  { id: "default", name: "Degradado Hey U!", color: "" },
  { id: "olivo", name: "Verde olivo", color: "#6b8e23" },
  { id: "blanco", name: "Blanco", color: "#f5f5f5" },
  { id: "cielo", name: "Azul cielo", color: "#38bdf8" },
  { id: "celeste", name: "Celeste", color: "#a5d8ff" },
  { id: "gris", name: "Gris claro", color: "#cbd5e1" },
  { id: "naranja", name: "Naranja", color: "#fb923c" },
  { id: "rosa", name: "Rosa suave", color: "#f9a8d4" },
  { id: "militar", name: "Verde militar", color: "#4b5320" },
];

// 12 colores de texto para los globos propios
export const TEXT_COLORS: { id: string; name: string; color: string; bold: boolean }[] = [
  { id: "negro", name: "Negro", color: "#111111", bold: false },
  { id: "blanco", name: "Blanco", color: "#ffffff", bold: false },
  { id: "azul", name: "Azul", color: "#2563eb", bold: false },
  { id: "verde", name: "Verde", color: "#16a34a", bold: false },
  { id: "amarillo", name: "Amarillo", color: "#eab308", bold: false },
  { id: "gris", name: "Gris oscuro", color: "#374151", bold: false },
  { id: "marino", name: "Azul marino", color: "#1e3a8a", bold: false },
  { id: "rojo", name: "Rojo", color: "#dc2626", bold: false },
  { id: "morado", name: "Morado", color: "#7c3aed", bold: false },
  { id: "negro-b", name: "Negro con negritas", color: "#111111", bold: true },
  { id: "azul-b", name: "Azul con negritas", color: "#2563eb", bold: true },
  { id: "verde-b", name: "Verde con negritas", color: "#16a34a", bold: true },
];

// Íconos de la app (variantes de color para el launcher)
export const APP_ICONS: { id: string; name: string; bg: [string, string] }[] = [
  { id: "original", name: "Original", bg: ["#8b5cf6", "#ec4899"] },
  { id: "azul", name: "Azul", bg: ["#1d7fe8", "#12b3c7"] },
  { id: "dorado", name: "Dorado", bg: ["#d8ab3c", "#f2cd6e"] },
  { id: "naranja", name: "Naranja", bg: ["#f97316", "#f43f5e"] },
  { id: "verde", name: "Verde", bg: ["#17a34a", "#0fbfa4"] },
  { id: "rojo", name: "Rojo", bg: ["#ef4444", "#f97316"] },
];

export function iconFileFor(id: string, size: 192 | 512 = 192): string {
  if (id === "original") return `/icons/icon-${size}.png`;
  return `/icons/icon-${id}-${size}.png`;
}

// Fondos de chat
export const WALLPAPERS: { id: Prefs["wallpaper"]; name: string; css: string }[] = [
  { id: "puntos", name: "Puntos", css: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px) 0 0 / 22px 22px" },
  { id: "diagonal", name: "Diagonal", css: "repeating-linear-gradient(45deg, rgba(255,255,255,0.03) 0 8px, transparent 8px 16px)" },
  { id: "corazones", name: "Corazones", css: "radial-gradient(circle at 50% 50%, rgba(236,72,153,0.07) 3px, transparent 4px) 0 0 / 26px 26px" },
  { id: "ninguno", name: "Ninguno", css: "none" },
];

// Aplica el tema + preferencias como variables CSS sobre el documento
export function applyPrefs(p: Prefs) {
  if (typeof document === "undefined") return;
  const t = THEMES.find((x) => x.id === p.theme) ?? THEMES[THEMES.length - 1];
  const r = document.documentElement.style;
  r.setProperty("--bg", t.vars.bg);
  r.setProperty("--surface", t.vars.surface);
  r.setProperty("--surface2", t.vars.surface2);
  r.setProperty("--line", t.vars.line);
  r.setProperty("--ink", t.vars.ink);
  r.setProperty("--dim", t.vars.dim);
  r.setProperty("--accent", t.vars.accent);
  r.setProperty("--accent2", t.vars.accent2);
  const bubble = BUBBLES.find((b) => b.id === p.bubble);
  r.setProperty("--bubble-me", bubble?.color ? bubble.color : "linear-gradient(135deg, var(--accent), var(--accent2))");
  const tc = TEXT_COLORS.find((c) => c.id === p.textColor);
  r.setProperty("--bubble-text", tc?.color ?? "#ffffff");
  r.setProperty("--bubble-bold", tc?.bold ? "700" : "400");
  // Ícono del navegador y barra del sistema
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t.vars.bg);
  const fav = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
  if (fav) fav.href = iconFileFor(p.appIcon);
}

// Tonos de notificación con WebAudio
export function playTone(id: string) {
  if (typeof window === "undefined") return;
  try {
    const tone = [...TONES].find((t) => t.id === id) ?? TONES[0];
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    tone.notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.16);
    });
  } catch { /* audio no disponible */ }
}

export function chatStyleClass(style: Prefs["chatStyle"]): string {
  switch (style) {
    case "clasico": return "rounded-lg";
    case "compacto": return "rounded-xl px-2.5 py-1.5";
    default: return "rounded-2xl";
  }
}
