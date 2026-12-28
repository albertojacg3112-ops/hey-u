"use client";
// ============================================================
// DICTADO POR VOZ DE HEY U! · Gold Life Int.
// Un solo motor de voz para toda la app: Job (tu IA personal),
// Flux Studio (imágenes), Orex (videos) y ShaamView (animes).
// Tocas el micrófono, hablas, y tu orden se escribe sola en el
// cuadro de texto. Funciona en Chrome, Edge y navegadores de
// Android; si el navegador no soporta dictado (por ejemplo en
// iPhone), el botón de micrófono simplemente no se muestra:
// ahí se usa el micrófono del propio teclado del teléfono.
// ============================================================
import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

// Reconocedor de voz del navegador (Web Speech API)
export interface VozRec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}
type VozCtor = new () => VozRec;

// ¿El navegador actual puede dictar por voz?
export function vozSoportada(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: VozCtor; webkitSpeechRecognition?: VozCtor };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * Hook de dictado: convierte la voz en texto en español.
 * `onTexto` recibe lo que dices mientras hablas (se escribe en
 * vivo en el cuadro de texto). Devuelve `escuchando` (para pintar
 * el botón en rojo) y `toggle` (para iniciar o detener).
 */
export function useDictado(onTexto: (texto: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const recRef = useRef<VozRec | null>(null);
  const cbRef = useRef(onTexto);
  cbRef.current = onTexto;

  const toggle = () => {
    const w = window as unknown as { SpeechRecognition?: VozCtor; webkitSpeechRecognition?: VozCtor };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    // Si ya está escuchando, detener
    if (recRef.current) {
      try { recRef.current.stop(); } catch { /* */ }
      recRef.current = null;
      setEscuchando(false);
      return;
    }
    try {
      const rec: VozRec = new SR();
      rec.lang = "es-MX";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        let t = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        const texto = t.trim();
        if (texto) cbRef.current(texto);
      };
      rec.onend = () => { recRef.current = null; setEscuchando(false); };
      rec.onerror = () => { recRef.current = null; setEscuchando(false); };
      recRef.current = rec;
      setEscuchando(true);
      rec.start();
    } catch {
      setEscuchando(false);
    }
  };

  // Al cerrar la pantalla, soltar el micrófono
  useEffect(() => () => { try { recRef.current?.stop(); } catch { /* */ } }, []);

  return { escuchando, toggle };
}

/**
 * Botón de micrófono listo para colocar junto a cualquier cuadro
 * de texto. Si el navegador no soporta dictado, no se dibuja.
 * `vivo` = true pinta el botón en rojo con pulso (está escuchando).
 */
export function BotonDictado({ onTexto, vivo, alTocar, titulo = "Dictar por voz" }: {
  onTexto: (texto: string) => void;
  vivo: boolean;
  alTocar: () => void;
  titulo?: string;
}) {
  if (!vozSoportada()) return null;
  return (
    <button onClick={alTocar} aria-label={titulo} title={titulo}
      className={`p-2.5 rounded-full transition shrink-0 ${
        vivo ? "bg-rose-500 text-white animate-pulse" : "bg-white/10 text-dim hover:text-ink"
      }`}>
      <Icon name={vivo ? "micOff" : "mic"} size={16} />
    </button>
  );
}
