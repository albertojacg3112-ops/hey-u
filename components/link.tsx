// Vinculación de dispositivos: Hey U! Web en PC se conecta escaneando un QR con el celular
// (flujo estilo WhatsApp Web). En la demo, la aprobación se simula desde el celular o la propia PC.
"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Icon, HeyULogo } from "./icons";
import { PrimaryButton } from "./ui";

const LINK_KEY = "heyu_web_linked";
const EVENT = "heyu-link-change";

// ---------- Estado de vinculación (compartido) ----------
const listeners = new Set<() => void>();

export function isWebLinked(): boolean {
  if (typeof window === "undefined") return false;
  try { return localStorage.getItem(LINK_KEY) === "1"; } catch { return false; }
}

export function setWebLinked(v: boolean) {
  try { localStorage.setItem(LINK_KEY, v ? "1" : "0"); } catch { /* sin almacenamiento */ }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === LINK_KEY) cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWebLinked(): boolean {
  return React.useSyncExternalStore(subscribe, isWebLinked, () => false);
}

// ---------- Detección de escritorio ----------
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isDesktop;
}

// ---------- Pantalla de vinculación en PC ----------
function randomCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const pick = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `HEYU-${pick(4)}-${pick(4)}`;
}

export function DesktopLinkGate() {
  const code = useMemo(randomCode, []);
  const [phase, setPhase] = useState<"waiting" | "checking" | "done">("waiting");

  useEffect(() => {
    if (phase !== "checking") return;
    const t = window.setTimeout(() => { setPhase("done"); setWebLinked(true); }, 1400);
    return () => window.clearTimeout(t);
  }, [phase]);

  return (
    <div className="fixed inset-0 z-[90] bg-[#0b0b16] overflow-hidden flex items-center justify-center px-6">
      {/* Blobs animados de fondo */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="blob absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full blur-3xl opacity-30" style={{ background: "radial-gradient(circle, var(--accent), transparent 70%)" }} />
        <div className="blob absolute bottom-[-140px] right-[-80px] w-[520px] h-[520px] rounded-full blur-3xl opacity-25" style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)", animationDelay: "-6s" }} />
        <div className="blob absolute top-1/3 right-1/4 w-[300px] h-[300px] rounded-full blur-3xl opacity-20" style={{ background: "radial-gradient(circle, #22d3ee, transparent 70%)", animationDelay: "-3s" }} />
      </div>

      <div className="relative w-full max-w-4xl grid lg:grid-cols-[1.2fr_1fr] gap-10 items-center fadeup">
        {/* Texto */}
        <div>
          <div className="flex items-center gap-3 mb-6">
            <HeyULogo size={44} className="floaty" />
            <span className="text-3xl font-extrabold tracking-tight">Hey U<span style={{ color: "var(--accent)" }}>!</span> <span className="text-dim font-bold text-2xl">Web</span></span>
          </div>
          <h1 className="text-2xl font-bold mb-2">Conecta tu celular y trae tus chats a la pantalla grande</h1>
          <p className="text-dim text-sm mb-6 max-w-md">Tus contactos y conversaciones viven en tu teléfono. Vincúlalo una vez y Hey U! Web quedará sincronizado en esta computadora.</p>
          <ol className="space-y-3 max-w-md">
            {[
              { n: 1, t: "Abre Hey U! en tu celular", d: "Escanea el código QR con la cámara: se abrirá la app al instante." },
              { n: 2, t: "Ve a Perfil > Dispositivos vinculados", d: "Y toca Aprobar conexión para autorizar esta computadora." },
              { n: 3, t: "Listo", d: "Tus chats, estados y canales aparecerán aquí en tiempo real." },
            ].map((s) => (
              <li key={s.n} className="flex gap-3">
                <span className="grad w-7 h-7 rounded-full grid place-items-center text-white text-sm font-bold shrink-0">{s.n}</span>
                <div>
                  <p className="text-sm font-semibold">{s.t}</p>
                  <p className="text-xs text-dim">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Tarjeta QR */}
        <div className="popin bg-surface border border-line rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center">
          <div className="bg-white rounded-2xl p-3 relative">
            <img src="/seed/qr-link.png" alt="Código QR para vincular tu celular" width={216} height={216} className="block" draggable={false} />
            {phase === "done" && (
              <div className="absolute inset-3 rounded-xl grid place-items-center" style={{ background: "rgba(11,11,22,0.82)" }}>
                <div className="fadeup flex flex-col items-center gap-2">
                  <span className="grad w-12 h-12 rounded-full grid place-items-center text-white"><Icon name="check" size={26} /></span>
                  <p className="text-sm font-bold text-white">Conectado</p>
                </div>
              </div>
            )}
          </div>
          <p className="text-[11px] text-dim mt-3">Escanea con la cámara de tu celular</p>
          <div className="mt-2 bg-surface2 border border-line rounded-full px-3 py-1 text-[11px] font-mono tracking-wider text-dim">{code}</div>

          <div className="mt-4 flex items-center gap-2 text-xs text-dim min-h-[20px]">
            {phase === "waiting" && (<><span className="w-2 h-2 rounded-full pulse-dot" style={{ background: "var(--accent)" }} /> Esperando tu celular…</>)}
            {phase === "checking" && (<><span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" /> Verificando identidad…</>)}
            {phase === "done" && (<><span className="w-2 h-2 rounded-full bg-emerald-400" /> Hey U! Web conectado</>)}
          </div>

          <PrimaryButton className="w-full mt-4" disabled={phase !== "waiting"} onClick={() => setPhase("checking")}>
            {phase === "waiting" ? "Aprobar desde mi celular (demo)" : phase === "checking" ? "Conectando…" : "¡Conectado!"}
          </PrimaryButton>
          <p className="text-[11px] text-dim mt-3">Demo: aprueba aquí para entrar. En la versión final, la aprobación llega desde tu teléfono.</p>
        </div>
      </div>
    </div>
  );
}

// ---------- Tarjeta de dispositivos vinculados (perfil) ----------
export function LinkDevicesCard() {
  const linked = useWebLinked();
  const [approveOpen, setApproveOpen] = useState(false);
  return (
    <>
      <p className="text-xs font-bold text-dim uppercase tracking-wide mt-5 mb-2">Dispositivos vinculados</p>
      <div className="bg-surface2 border border-line rounded-3xl overflow-hidden">
        {linked ? (
          <div className="flex items-center gap-3 p-3.5">
            <span className="w-9 h-9 rounded-xl grad grid place-items-center text-white shrink-0"><Icon name="globe" size={17} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Hey U! Web</p>
              <p className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> Activa ahora · Chrome en tu computadora
              </p>
            </div>
            <button
              onClick={() => setWebLinked(false)}
              className="text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-full px-3 py-1.5 active:scale-95 transition">
              Cerrar sesión
            </button>
          </div>
        ) : (
          <button onClick={() => setApproveOpen(true)} className="w-full flex items-center gap-3 p-3.5 hover:bg-white/5 text-left">
            <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name="qr" size={17} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Vincular Hey U! Web</p>
              <p className="text-[11px] text-dim">Escanea el QR desde tu PC y aprueba aquí</p>
            </div>
            <Icon name="right" size={16} className="text-dim shrink-0" />
          </button>
        )}
      </div>

      <ModalApprove open={approveOpen} onClose={() => setApproveOpen(false)} />
    </>
  );
}

function ModalApprove({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center p-4 bg-black/60" onClick={onClose}>
      <div className="popin w-full rounded-3xl bg-surface border border-line shadow-2xl max-h-[85dvh] flex flex-col" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h3 className="font-bold text-lg">Hey U! Web quiere conectarse</h3>
          <button onClick={onClose} className="grid place-items-center rounded-full p-2 text-dim hover:text-ink" aria-label="Cerrar"><Icon name="x" size={20} /></button>
        </div>
        <div className="px-5 pb-5 overflow-y-auto">
          <div className="flex items-center gap-3 bg-surface2 border border-line rounded-2xl p-3.5 mb-4">
            <HeyULogo size={38} />
            <div>
              <p className="text-sm font-semibold">Solicitud de acceso</p>
              <p className="text-xs text-dim">Chrome · Windows · Cd. de México</p>
            </div>
          </div>
          <p className="text-sm text-dim">Si escaneaste el código QR en tu computadora, aprueba la conexión para ver tus chats allá.</p>
          <PrimaryButton className="w-full mt-4" onClick={() => { setWebLinked(true); onClose(); }}>
            Aprobar conexión
          </PrimaryButton>
          <button onClick={onClose} className="w-full mt-2 text-sm text-dim font-semibold py-2">Ahora no</button>
        </div>
      </div>
    </div>
  );
}
