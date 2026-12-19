// ============================================================
// Acciones universales de Hey U!: press largo, confirmación de
// borrado y edición de cualquier dato enviado/subido.
//
//  • useLongPress(cb): deja presionado 500 ms (o doble clic en PC)
//    y dispara la acción con vibración háptica.
//  • ConfirmSheet: "¿Esta acción borra este dato?" con Cancelar /
//    Eliminar. Se usa SIEMPRE antes de borrar cualquier cosa.
//  • EditSheet: editor de texto para mensajes, posts, comentarios…
// ============================================================
"use client";
import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

// ---------- Press largo (móvil + PC) ----------
export function useLongPress(onLong?: () => void, ms = 480) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const fire = () => {
    clear();
    if (fired.current || !onLong) return;
    fired.current = true;
    window.setTimeout(() => { fired.current = false; }, 350);
    try { navigator.vibrate?.(25); } catch { /* sin vibración */ }
    onLong();
  };

  const start = () => {
    if (!onLong) return;
    clear();
    timer.current = window.setTimeout(fire, ms);
  };

  useEffect(() => clear, []);

  const handlers = {
    onTouchStart: start,
    onTouchEnd: clear,
    onTouchMove: clear,      // si el usuario hace scroll, cancela
    onTouchCancel: clear,
    onMouseDown: start,
    onMouseUp: clear,
    onMouseLeave: clear,
    onContextMenu: (e: React.MouseEvent) => {
      // clic derecho en PC abre el menú de acciones
      if (onLong) { e.preventDefault(); fire(); }
    },
    onDoubleClick: () => { if (onLong) fire(); },
  };

  // Si no hay acción, devuelve handlers inertes (no rompe el contenido)
  if (!onLong) {
    return {
      onTouchStart: () => {}, onTouchEnd: () => {}, onTouchMove: () => {},
      onTouchCancel: () => {}, onMouseDown: () => {}, onMouseUp: () => {},
      onMouseLeave: () => {},
      onContextMenu: () => {}, onDoubleClick: () => {},
    };
  }
  return handlers;
}

// ---------- Menú de acciones (aparece con el press largo) ----------
export interface MenuAction {
  icon: string;
  label: string;
  danger?: boolean;
  onClick: () => void;
}

export function ActionSheet({ open, onClose, title, actions }: {
  open: boolean; onClose: () => void; title?: string; actions: MenuAction[];
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[126] bg-black/55 flex items-end justify-center pb-8" onClick={onClose}>
      <div
        className="popin w-full max-w-sm mx-4 bg-surface border border-line rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <p className="text-[11px] font-bold text-dim uppercase tracking-wide px-5 pt-4 pb-1 truncate">{title}</p>
        )}
        <div className="p-3">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={() => { onClose(); a.onClick(); }}
              className={`w-full flex items-center gap-3 p-3.5 rounded-2xl text-left transition ${a.danger ? "hover:bg-rose-500/10" : "hover:bg-white/5"}`}
            >
              <Icon name={a.icon} size={18} className={a.danger ? "text-rose-400" : "text-dim"} />
              <span className={`text-sm font-semibold ${a.danger ? "text-rose-400" : ""}`}>{a.label}</span>
            </button>
          ))}
          <button onClick={onClose} className="w-full flex items-center justify-center p-3 rounded-2xl text-sm font-semibold text-dim hover:bg-white/5">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Confirmación de borrado (obligatoria) ----------
export function ConfirmSheet({ open, onClose, onConfirm, label, busy }: {
  open: boolean; onClose: () => void; onConfirm: () => void; label?: string; busy?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[127] grid place-items-center p-4 bg-black/70" onClick={busy ? undefined : onClose}>
      <div className="popin w-full rounded-3xl bg-surface border border-line shadow-2xl max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 pt-6 pb-2 text-center">
          <span className="mx-auto mb-3 w-14 h-14 rounded-full bg-rose-500/15 grid place-items-center">
            <Icon name="trash" size={24} className="text-rose-400" />
          </span>
          <h3 className="font-bold text-lg">¿Esta acción borra este dato?</h3>
          <p className="text-sm text-dim mt-1.5">
            {label ? <>Se eliminará para todos: <b className="text-ink">{label}</b>.</> : "Se eliminará para todos y no se puede deshacer."}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 px-5 pb-6 pt-3">
          <button onClick={onClose} disabled={busy} className="bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold">
            Cancelar
          </button>
          <button onClick={onConfirm} disabled={busy} className="bg-rose-500 text-white rounded-2xl py-3 text-sm font-bold disabled:opacity-50">
            {busy ? "Eliminando…" : "Eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Editor de texto universal ----------
export function EditSheet({ open, onClose, onSave, initial, title, placeholder, maxLength = 2000 }: {
  open: boolean; onClose: () => void;
  onSave: (text: string) => Promise<void> | void;
  initial?: string; title?: string; placeholder?: string; maxLength?: number;
}) {
  const [text, setText] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setText(initial ?? ""); setBusy(false); }
  }, [open, initial]);

  if (!open) return null;

  const save = async () => {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    try {
      await onSave(v);
      onClose();
    } catch { /* el padre muestra el toast */ }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[127] grid place-items-center p-4 bg-black/70" onClick={busy ? undefined : onClose}>
      <div className="popin w-full rounded-3xl bg-surface border border-line shadow-2xl max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4 pb-1">
          <h3 className="font-bold text-lg">{title ?? "Editar"}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full text-dim hover:bg-white/10" aria-label="Cerrar">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="px-5 pb-5 pt-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, maxLength))}
            autoFocus
            rows={4}
            placeholder={placeholder ?? "Escribe el nuevo contenido"}
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm resize-none"
          />
          <div className="flex items-center justify-between mt-2 mb-3">
            <span className="text-[11px] text-dim">{text.length}/{maxLength}</span>
            <span className="text-[11px] text-dim">Todos verán "editado"</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onClose} disabled={busy} className="bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold">
              Cancelar
            </button>
            <button onClick={() => void save()} disabled={!text.trim() || busy} className="grad text-white rounded-2xl py-3 text-sm font-bold disabled:opacity-40">
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Punto de "editado" ----------
export function EditedTag({ edited }: { edited?: boolean }) {
  if (!edited) return null;
  return <span className="italic opacity-70"> · editado</span>;
}
