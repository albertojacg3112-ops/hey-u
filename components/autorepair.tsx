// ============================================================
// AGENTE AUTORREPARADOR DE HEY U!
// Capa anti-caídas para que la app NUNCA se quede en blanco:
//
//  1. AutoRepairBoundary — atrapa errores de render y se repara
//     sola (remonta el componente hasta 2 veces; si persiste,
//     muestra una pantalla amable con recarga automática).
//  2. Watchdog — vigila errores globales de JS/promesas, guarda
//     un registro local y avisa con toasts; NUNCA tumba la app.
//  3. ConnectionBanner — muestra "Sin conexión" y al volver la
//     red dispara la resincronización y el reenvío de mensajes
//     pendientes (cola en store.tsx escucha "heyu-resync").
// ============================================================
"use client";
import React from "react";
import { Icon } from "./icons";

// ---------- Registro local de errores (últimos 30) ----------
const LOG_KEY = "heyu_errlog_v1";

export function logError(kind: string, msg: string, detail?: string) {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    const list: { t: number; k: string; m: string; d?: string }[] = raw ? JSON.parse(raw) : [];
    list.push({ t: Date.now(), k: kind, m: String(msg ?? "").slice(0, 300), d: detail?.slice?.(0, 300) });
    while (list.length > 30) list.shift();
    localStorage.setItem(LOG_KEY, JSON.stringify(list));
  } catch { /* almacenamiento lleno: ignora */ }
  try { console.warn("[Hey U! autorreparador]", kind, msg); } catch { /* */ }
}

export function readErrorLog(): { t: number; k: string; m: string; d?: string }[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

// ---------- Pantallas del agente ----------
function RepairSplash() {
  return (
    <div className="fixed inset-0 z-[150] grid place-items-center bg-[#0b0b16]">
      <div className="flex flex-col items-center gap-4 text-center px-8">
        <span className="w-14 h-14 rounded-full bg-white/5 grid place-items-center">
          <span className="w-8 h-8 rounded-full border-[3px] border-white/20 border-t-[#f97316] animate-spin" />
        </span>
        <p className="text-white font-bold">Reparando la app…</p>
        <p className="text-white/50 text-xs">Detectamos un fallo y lo estamos corrigiendo automáticamente</p>
      </div>
    </div>
  );
}

function CrashCard({ onReload, count }: { onReload: () => void; count: number }) {
  const [sec, setSec] = React.useState(6);
  React.useEffect(() => {
    const iv = window.setInterval(() => setSec((s) => s - 1), 1000);
    return () => window.clearInterval(iv);
  }, []);
  React.useEffect(() => {
    if (sec <= 0) onReload();
  }, [sec, onReload]);
  return (
    <div className="fixed inset-0 z-[150] grid place-items-center bg-[#0b0b16] px-6">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto w-16 h-16 rounded-3xl bg-white/5 grid place-items-center mb-4">
          <Icon name="zap" size={26} className="text-[#f97316]" />
        </div>
        <h1 className="text-white text-xl font-extrabold">La página no pudo cargar</h1>
        <p className="text-white/55 text-sm mt-2 leading-relaxed">
          No te preocupes: tus datos están a salvo en la nube. Reintentamos automáticamente en{" "}
          <b className="text-white">{Math.max(0, sec)} s</b> o puedes hacerlo ahora.
        </p>
        <div className="grid gap-2 mt-6">
          <button onClick={onReload} className="grad w-full text-white font-bold rounded-2xl py-3.5">
            Recargar ahora
          </button>
          <button onClick={() => { try { window.history.back(); } catch { window.location.reload(); } }}
            className="bg-white/5 border border-white/15 text-white font-semibold rounded-2xl py-3.5 text-sm">
            Volver
          </button>
          <button onClick={() => setSec(999999)} className="text-white/40 text-xs underline py-1">
            Detener reintento automático
          </button>
        </div>
        {count > 1 && <p className="text-white/30 text-[11px] mt-3">Reparación automática #{count} en esta sesión</p>}
      </div>
    </div>
  );
}

// ---------- Límite de errores con autorreparación ----------
interface BoundaryProps { children: React.ReactNode }
interface BoundaryState { error: Error | null; repairing: boolean; attempts: number }

export class AutoRepairBoundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, repairing: false, attempts: 0 };

  static getDerivedStateFromError(error: Error): Partial<BoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info?: unknown) {
    logError("render", error?.message ?? String(error), (info as any)?.componentStack);
    // Autorreparación: hasta 2 remontajes automáticos antes de recargar
    if (this.state.attempts < 2) {
      this.setState((s) => ({ attempts: s.attempts + 1, repairing: true }));
      window.setTimeout(() => this.setState({ error: null, repairing: false }), 1400);
    }
  }

  render() {
    const { error, repairing, attempts } = this.state;
    if (error) {
      if (repairing) return <RepairSplash />;
      return <CrashCard count={attempts} onReload={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}

// ---------- Vigilante global (errores de JS, promesas, red) ----------
export function Watchdog({ onStatus }: { onStatus?: (offline: boolean) => void }) {
  React.useEffect(() => {
    const onError = (e: ErrorEvent) => {
      logError("js", e.message ?? "error", `${e.filename}:${e.lineno}`);
      // No detenemos la app: solo registramos.
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e?.reason;
      logError("promise", r?.message ?? String(r ?? "promesa rechazada"));
    };
    const onOffline = () => {
      onStatus?.(true);
      try { window.dispatchEvent(new CustomEvent("heyu-offline")); } catch { /* */ }
    };
    const onOnline = () => {
      onStatus?.(false);
      logError("net", "conexión restablecida");
      // Orden de resincronización: la cola de envíos y los latidos lo escuchan
      try { window.dispatchEvent(new CustomEvent("heyu-resync")); } catch { /* */ }
    };
    const resync = () => {
      try { window.dispatchEvent(new CustomEvent("heyu-resync")); } catch { /* */ }
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    // Latido de salud: cada 45 s revisa la red y ordena reintentar pendientes
    const iv = window.setInterval(() => {
      if (navigator.onLine) resync();
    }, 45_000);

    // Si la pestaña vuelve a primer plano, reintenta también
    const onVisible = () => { if (document.visibilityState === "visible" && navigator.onLine) resync(); };
    document.addEventListener("visibilitychange", onVisible);

    if (!navigator.onLine) onStatus?.(true);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(iv);
    };
  }, [onStatus]);
  return null;
}

// ---------- Banner de conexión ----------
export function ConnectionBanner({ offline }: { offline: boolean }) {
  if (!offline) return null;
  return (
    <div className="fixed top-0 left-0 right-0 z-[140] fadeup" style={{ paddingTop: "max(env(safe-area-inset-top), 6px)" }}>
      <div className="mx-3 mt-1 rounded-2xl border border-amber-500/40 bg-amber-500/15 backdrop-blur px-4 py-2.5 flex items-center gap-2.5">
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
        <p className="text-[12.5px] font-semibold text-amber-200 flex-1">
          Sin conexión · la app se reconectará sola y enviará tus mensajes pendientes
        </p>
        <Icon name="zap" size={15} className="text-amber-300 shrink-0" />
      </div>
    </div>
  );
}

// ---------- Diagnóstico rápido (Ajustes → Ayuda lo usa) ----------
export function healthCheck(): { ok: boolean; online: boolean; errors: number } {
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;
  const errors = readErrorLog().length;
  return { ok: online, online, errors };
}
