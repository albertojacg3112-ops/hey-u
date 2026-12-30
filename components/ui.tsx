// Componentes de UI compartidos: Avatar, Modal, Sheet, botones, burbujas de ubicación
"use client";
import React, { useEffect, useRef } from "react";
import { avatarUri, gradCss } from "./data";
import { Icon } from "./icons";
import type { AdDoc } from "./cloud";

// Tarjeta de publicidad (la crea el administrador desde su panel;
// aparece en la sección que el dueño eligió al crear el anuncio)
export function AdCard({ ad }: { ad: AdDoc }) {
  return (
    <a href={ad.url || "#"} target={ad.url ? "_blank" : undefined} rel="noreferrer"
      className="block rounded-3xl border border-line bg-surface p-4 mt-3 active:scale-[.99] transition">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-dim">Publicidad</span>
        <span className="text-[11px] font-bold" style={{ color: ad.color || "var(--accent)" }}>{ad.brand}</span>
      </div>
      <p className="font-bold text-sm mt-2">{ad.title}</p>
      {ad.body && <p className="text-[12px] text-dim mt-0.5">{ad.body}</p>}
      <span className="inline-block grad text-white text-xs font-bold px-3.5 py-2 rounded-full mt-3">{ad.cta}</span>
    </a>
  );
}

export function Avatar({ name, grad, photo, size = 44, ring, seen, className }: {
  name: string; grad: [string, string]; photo?: string; size?: number;
  ring?: boolean; seen?: boolean; className?: string;
}) {
  const inner = (
    <img
      src={photo || avatarUri(name, grad)}
      alt={name}
      width={size} height={size}
      className={`rounded-full object-cover bg-surface2 ${className ?? ""}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
  if (!ring) return inner;
  return (
    <div
      className="rounded-full p-[2.5px]"
      style={{ background: seen ? "rgba(255,255,255,0.16)" : gradCss(grad) }}
    >
      {inner}
    </div>
  );
}

export function GroupAvatar({ name, grad, size = 44 }: { name: string; grad: [string, string]; size?: number }) {
  return (
    <div
      className="rounded-full grid place-items-center shrink-0 text-white font-bold overflow-hidden"
      style={{ width: size, height: size, background: gradCss(grad), fontSize: size * 0.38 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function IconButton({ name, onClick, label, size = 22, className, filled }: {
  name: string; onClick?: () => void; label?: string; size?: number; className?: string; filled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label ?? name}
      className={`grid place-items-center rounded-full p-2 text-dim hover:text-ink hover:bg-white/10 active:scale-90 transition ${className ?? ""}`}
    >
      <Icon name={name} size={size} fill={filled} />
    </button>
  );
}

export function PrimaryButton({ children, onClick, className, disabled }: {
  children: React.ReactNode; onClick?: () => void; className?: string; disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`grad text-white font-semibold rounded-2xl px-5 py-3 active:scale-[.97] transition shadow-lg shadow-black/30 disabled:opacity-40 disabled:active:scale-100 ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Modal({ open, onClose, children, title, width = 400 }: {
  open: boolean; onClose: () => void; children: React.ReactNode; title?: string; width?: number;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[118] grid place-items-center p-4 bg-black/60" onClick={onClose}>
      <div
        className="popin w-full rounded-3xl bg-surface border border-line shadow-2xl max-h-[85dvh] flex flex-col"
        style={{ maxWidth: `min(${width}px, calc(100dvw - 2rem))` }}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <h3 className="font-bold text-lg">{title}</h3>
            <IconButton name="x" onClick={onClose} label="Cerrar" />
          </div>
        )}
        <div className="px-5 pb-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: {
  open: boolean; onClose: () => void; children: React.ReactNode; title?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[119] bg-black/60" onClick={onClose}>
      <div
        className="sheetup fixed bottom-0 left-0 right-0 max-h-[80dvh] overflow-y-auto rounded-t-3xl bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 glass rounded-t-3xl px-5 pt-3 pb-2">
          <div className="mx-auto w-10 h-1 rounded-full bg-white/20" />
          {title && <h3 className="font-bold text-lg mt-2">{title}</h3>}
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-16 px-8">
      <div className="w-16 h-16 rounded-3xl bg-surface2 grid place-items-center text-dim mb-1">
        <Icon name={icon} size={28} />
      </div>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-dim max-w-[240px]">{desc}</p>
    </div>
  );
}

// Mapa simulado (SVG) con pin de ubicación y anillos en vivo
export function MapPreview({ lat, lng, live, compact }: { lat: number; lng: number; live?: boolean; compact?: boolean }) {
  const pctX = Math.min(88, Math.max(12, ((lng + 99.2) / 1.4) * 100));
  const pctY = Math.min(82, Math.max(14, ((20.1 - lat) / 1.4) * 100));
  return (
    <div className={`relative overflow-hidden rounded-xl bg-[#101024] border border-line ${compact ? "h-24 w-28" : "h-40 w-full"}`}>
      <svg viewBox="0 0 100 60" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
        <rect width="100" height="60" fill="#12122a" />
        <g stroke="#1e1e3f" strokeWidth="3.5" strokeLinecap="round">
          <path d="M-2 14 H102" /><path d="M-2 34 H102" /><path d="M-2 50 H102" />
          <path d="M18 -2 V62" /><path d="M44 -2 V62" /><path d="M72 -2 V62" />
        </g>
        <g stroke="#2a2a55" strokeWidth="1.4">
          <path d="M-2 8 H102" /><path d="M-2 42 H102" /><path d="M30 -2 V62" /><path d="M58 -2 V62" /><path d="M86 -2 V62" />
        </g>
        <path d="M44 34 Q58 30 66 20 T88 14" fill="none" stroke="var(--accent)" strokeWidth="1.6" opacity="0.5" strokeDasharray="3 2.5" />
        <circle cx="10" cy="52" r="5" fill="#153a2a" /><circle cx="92" cy="8" r="7" fill="#15203a" />
      </svg>
      <div className="absolute" style={{ left: `${pctX}%`, top: `${pctY}%`, transform: "translate(-50%,-50%)" }}>
        {live && (
          <span className="pulse-ring absolute inset-0 rounded-full" style={{ background: "var(--accent)", opacity: 0.4 }} />
        )}
        <span className="relative block w-3.5 h-3.5 rounded-full border-2 border-white shadow" style={{ background: "var(--accent)" }} />
      </div>
      {live && (
        <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: "var(--accent)" }}>
          EN VIVO
        </span>
      )}
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`w-11 h-6.5 h-[26px] rounded-full p-[3px] transition ${on ? "" : "bg-white/15"}`}
      style={on ? { background: "var(--accent)" } : undefined}
      aria-pressed={on}
    >
      <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${on ? "translate-x-[19px]" : ""}`} />
    </button>
  );
}

// Gancho para cerrar modales al presionar Escape
export function useEscape(onClose: () => void, active: boolean) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") ref.current(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [active]);
}
