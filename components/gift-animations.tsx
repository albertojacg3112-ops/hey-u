// ============================================================
// MOTOR DE ANIMACIONES DE REGALOS EN DIRECTOS (efectos flotantes)
// con identidad propia de Hey U!
//
//  • La IA de Hey U! genera la animación automáticamente según el
//    valor del sticker (autoAnimFor) o usa la que el administrador
//    eligió en el panel ("+ Agregar sticker").
//  • Los eventos llegan por Firestore (channels/{id}/giftEvents),
//    así TODOS los espectadores ven la misma animación al instante.
//  • Todo es CSS puro: corre suave incluso en celulares de gama baja.
// ============================================================
"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { subscribeLiveGiftEvents, type LiveGiftEvent } from "./cloud";

// ---------- Catálogo de animaciones (lo usa el panel de admin) ----------
export const GIFT_ANIMATIONS: { id: string; name: string }[] = [
  { id: "auto",      name: "Auto · la IA elige" },
  { id: "none",      name: "Sin animación (solo flotar)" },
  { id: "rain",      name: "Lluvia de stickers" },
  { id: "explode",   name: "Explosión desde el centro" },
  { id: "fireworks", name: "Fuegos artificiales" },
  { id: "coins",     name: "Lluvia de Gold Coins" },
  { id: "rocket",    name: "Cohete despegando" },
  { id: "giant",     name: "Sticker gigante en pantalla" },
  { id: "hearts",    name: "Lluvia de corazones" },
];

// La "IA" de Hey U!: mientras más caro el regalo, más espectacular la animación
export function autoAnimFor(coins: number): string {
  if (coins >= 100) return "rocket";
  if (coins >= 50) return "coins";
  if (coins >= 10) return "fireworks";
  if (coins >= 3) return "explode";
  if (coins >= 1) return "rain";
  return "none";
}

function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

// ---------- Estilos CSS (se inyectan una sola vez) ----------
export function ensureFxStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById("heyu-fx-styles")) return;
  const st = document.createElement("style");
  st.id = "heyu-fx-styles";
  st.textContent = `
@keyframes heyu-rain {
  0%   { transform: translate3d(0,-8vh,0) rotate(0deg); opacity: 0; }
  8%   { opacity: 1; }
  100% { transform: translate3d(var(--sway,0px),112vh,0) rotate(340deg); opacity: .9; }
}
@keyframes heyu-burst {
  0%   { transform: translate(-50%,-50%) scale(.2); opacity: 0; }
  12%  { opacity: 1; }
  100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.15) rotate(var(--rot,40deg)); opacity: 0; }
}
@keyframes heyu-coin {
  0%   { transform: translate3d(0,-10vh,0) rotateY(0deg); opacity: 0; }
  10%  { opacity: 1; }
  100% { transform: translate3d(var(--sway,0px),115vh,0) rotateY(720deg); opacity: .85; }
}
@keyframes heyu-rocket {
  0%   { transform: translate(-50%,20vh) scale(.55) rotate(-6deg); opacity: 0; }
  10%  { opacity: 1; }
  55%  { transform: translate(-50%,-2vh) scale(1.15) rotate(5deg); }
  75%  { transform: translate(-50%,-18vh) scale(1.3) rotate(-3deg); opacity: 1; }
  100% { transform: translate(-50%,-70vh) scale(1.5) rotate(0deg); opacity: 0; }
}
@keyframes heyu-giant {
  0%   { transform: translate(-50%,-50%) scale(0) rotate(-14deg); opacity: 0; filter: blur(6px); }
  18%  { transform: translate(-50%,-50%) scale(1.35) rotate(6deg); opacity: 1; filter: blur(0); }
  30%  { transform: translate(-50%,-50%) scale(1.1) rotate(-3deg); }
  45%  { transform: translate(-50%,-50%) scale(1.3) rotate(4deg); }
  80%  { transform: translate(-50%,-50%) scale(1.25) rotate(0deg); opacity: 1; }
  100% { transform: translate(-50%,-50%) scale(1.7) rotate(0deg); opacity: 0; }
}
@keyframes heyu-glow {
  0%,100% { opacity: .25; transform: translate(-50%,-50%) scale(1); }
  50%     { opacity: .6;  transform: translate(-50%,-50%) scale(1.35); }
}
@keyframes heyu-heart {
  0%   { transform: translate3d(0,12vh,0) scale(.5); opacity: 0; }
  12%  { opacity: 1; }
  100% { transform: translate3d(var(--sway,0px),-70vh,0) scale(1.25); opacity: 0; }
}
@keyframes heyu-trail {
  0%   { transform: translate3d(0,0,0) scale(.8); opacity: .95; }
  100% { transform: translate3d(var(--dx,-10px),16vh,0) scale(.2); opacity: 0; }
}
@keyframes heyu-tag {
  0%   { transform: translateY(16px); opacity: 0; }
  12%  { transform: translateY(0);    opacity: 1; }
  82%  { transform: translateY(0);    opacity: 1; }
  100% { transform: translateY(-10px); opacity: 0; }
}
@keyframes heyu-floatchip {
  0%   { transform: translateY(0) scale(.6); opacity: 0; }
  15%  { transform: translateY(-6px) scale(1); opacity: 1; }
  75%  { opacity: 1; }
  100% { transform: translateY(-64px) scale(.9); opacity: 0; }
}
@keyframes heyu-tapheart {
  0%   { transform: translate(-50%,-50%) scale(.4); opacity: 0; }
  15%  { transform: translate(-50%,-60%) scale(1.1); opacity: 1; }
  100% { transform: translate(calc(-50% + var(--sway,10px)),-190%) scale(.75) rotate(var(--rot,10deg)); opacity: 0; }
}
`;
  document.head.appendChild(st);
}

// ============ Una animación de regalo (overlay completo) ============
// `boxed`: se dibuja dentro del contenedor del padre (para la vista
// previa del panel de administrador) en vez de toda la pantalla.
export function GiftFx({ event, boxed, durationMs = 5200, onDone }: {
  event: { giftName: string; emoji: string; coins: number; animation?: string; color?: string; fromName?: string };
  boxed?: boolean;
  durationMs?: number;
  onDone?: () => void;
}) {
  const [gone, setGone] = useState(false);
  const anim = !event.animation || event.animation === "auto" ? autoAnimFor(event.coins) : event.animation;
  const color = event.color || "#f59e0b";

  useEffect(() => {
    ensureFxStyles();
    setGone(false);
    const t = setTimeout(() => { setGone(true); onDone?.(); }, durationMs);
    return () => clearTimeout(t);
  }, [event, durationMs]); // eslint-disable-line react-hooks/exhaustive-deps

  const particles = useMemo(() => {
    // Genera las piezas según la animación (cada una con su azar)
    if (anim === "rain" || anim === "coins") {
      const n = anim === "coins" ? 14 : 16;
      return Array.from({ length: n }, (_, i) => ({
        key: `p${i}`, emoji: anim === "coins" ? "🪙" : event.emoji,
        style: {
          left: `${rand(2, 94)}%`, top: "0",
          fontSize: `${rand(18, 34)}px`,
          animation: `heyu-${anim === "coins" ? "coin" : "rain"} ${rand(1600, 3000)}ms linear ${rand(0, 900)}ms both`,
          ["--sway" as any]: `${rand(-40, 40)}px`,
        } as React.CSSProperties,
      }));
    }
    if (anim === "explode" || anim === "fireworks") {
      const bursts = anim === "fireworks"
        ? [{ x: 30, y: 32, n: 10 }, { x: 68, y: 26, n: 10 }, { x: 50, y: 55, n: 12 }]
        : [{ x: 50, y: 45, n: 16 }];
      const out: { key: string; emoji: string; style: React.CSSProperties }[] = [];
      bursts.forEach((b, bi) => {
        for (let i = 0; i < b.n; i++) {
          const ang = (Math.PI * 2 * i) / b.n + rand(-0.2, 0.2);
          const dist = rand(90, 190);
          out.push({
            key: `b${bi}p${i}`, emoji: i % 3 === 0 ? "✨" : event.emoji,
            style: {
              left: `${b.x}%`, top: `${b.y}%`,
              fontSize: `${rand(20, 34)}px`,
              animation: `heyu-burst ${rand(1200, 1900)}ms ease-out ${bi * 260 + rand(0, 140)}ms both`,
              ["--dx" as any]: `${Math.cos(ang) * dist}px`,
              ["--dy" as any]: `${Math.sin(ang) * dist}px`,
              ["--rot" as any]: `${rand(-70, 70)}deg`,
              filter: `drop-shadow(0 0 8px ${color})`,
            } as React.CSSProperties,
          });
        }
      });
      return out;
    }
    if (anim === "hearts") {
      return Array.from({ length: 14 }, (_, i) => ({
        key: `h${i}`, emoji: i % 3 === 0 ? "💛" : "💗",
        style: {
          left: `${rand(4, 92)}%`, top: "0",
          fontSize: `${rand(20, 40)}px`,
          animation: `heyu-heart ${rand(1800, 3200)}ms ease-out ${rand(0, 1000)}ms both`,
          ["--sway" as any]: `${rand(-50, 50)}px`,
          filter: `drop-shadow(0 0 6px ${color})`,
        } as React.CSSProperties,
      }));
    }
    if (anim === "rocket") {
      return Array.from({ length: 12 }, (_, i) => ({
        key: `t${i}`, emoji: i % 2 === 0 ? "🪙" : event.emoji,
        style: {
          left: `${rand(42, 58)}%`, top: "58%",
          fontSize: `${rand(14, 26)}px`,
          animation: `heyu-trail ${rand(900, 1500)}ms linear ${200 + i * 130}ms both`,
          ["--dx" as any]: `${rand(-28, 28)}px`,
        } as React.CSSProperties,
      }));
    }
    return [];
  }, [anim, event.emoji, color]);

  if (gone || anim === "none") return null;

  return (
    <div className={`pointer-events-none overflow-hidden ${boxed ? "absolute inset-0" : "fixed inset-0 z-[88]"}`}>
      {/* Piezas volando */}
      {particles.map((p) => (
        <span key={p.key} className="absolute select-none" style={p.style}>{p.emoji}</span>
      ))}

      {/* Protagonista del regalo */}
      {(anim === "rocket" || anim === "giant") && (
        <>
          <span
            className="absolute left-1/2 top-1/2 select-none rounded-full"
            style={{
              width: 220, height: 220,
              background: `radial-gradient(circle, ${color}55 0%, transparent 70%)`,
              animation: "heyu-glow 1600ms ease-in-out infinite",
            }}
          />
          <span
            className="absolute left-1/2 select-none"
            style={{
              top: anim === "giant" ? "50%" : "40%",
              fontSize: anim === "giant" ? "150px" : "110px",
              lineHeight: 1,
              animation: `heyu-${anim} 5200ms cubic-bezier(.22,.9,.3,1) both`,
              filter: `drop-shadow(0 10px 26px ${color}88)`,
            }}
          >
            {event.emoji}
          </span>
        </>
      )}

      {/* Etiqueta con el nombre del regalo y quien lo envió */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 select-none ${boxed ? "bottom-2" : "bottom-[22%]"}`}
        style={{ animation: "heyu-tag 5200ms ease both" }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold text-white shadow-lg"
          style={{ background: "linear-gradient(90deg, #7c3aed, #ec4899)", border: "1px solid rgba(255,255,255,.35)" }}>
          <span className="text-base leading-none">{event.emoji}</span>
          {event.fromName ? `${event.fromName} envió` : "Regalo"} {event.giftName}
          {event.coins > 0 && <span className="opacity-90">· {event.coins} 🪙</span>}
        </span>
      </div>
    </div>
  );
}

// ============ Cola de animaciones de un directo (anfitrión y espectadores) ============
export function LiveGiftOverlay({ channelId, fromNameOf }: {
  channelId: string;
  fromNameOf?: (uid: string) => string | undefined;
}) {
  const [queue, setQueue] = useState<{ ev: LiveGiftEvent; k: number }[]>([]);
  const seen = useRef<Set<string>>(new Set());
  const kRef = useRef(0);

  useEffect(() => {
    return subscribeLiveGiftEvents(channelId, (list) => {
      for (const ev of list) {
        if (seen.current.has(ev.id)) continue;
        seen.current.add(ev.id);
        if (seen.current.size > 60) seen.current = new Set(Array.from(seen.current).slice(-30));
        const k = ++kRef.current;
        setQueue((q) => [...q, { ev, k }]);
      }
    });
  }, [channelId]);

  const current = queue[0];
  const drop = () => setQueue((q) => q.slice(1));

  return (
    <>
      {current && (
        <GiftFx
          key={current.k}
          event={{ ...current.ev, fromName: fromNameOf?.(current.ev.fromUid) }}
          onDone={drop}
        />
      )}
    </>
  );
}

// ============ Corazón que sale al tocar la pantalla ============
export function TapHeart({ x, y }: { x: number; y: number }) {
  useEffect(() => { ensureFxStyles(); }, []);
  const rot = rand(-14, 14);
  const sway = rand(8, 26) * (Math.random() > 0.5 ? 1 : -1);
  return (
    <span
      className="pointer-events-none absolute select-none z-[86] text-[30px]"
      style={{
        left: x, top: y,
        animation: "heyu-tapheart 1100ms ease-out both",
        ["--sway" as any]: `${sway}px`,
        ["--rot" as any]: `${rot}deg`,
        filter: "drop-shadow(0 2px 8px rgba(236,72,153,.8))",
      }}
    >
      {["💗", "💖", "❤️"][Math.floor(Math.random() * 3)]}
    </span>
  );
}
