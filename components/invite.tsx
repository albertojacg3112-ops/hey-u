// Invitaciones: lee los contactos REALES del teléfono (Contact Picker API)
// y envía la invitación con enlace de descarga por SMS o mensajería.
// En iPhone/computadora el sistema no permite leer la agenda desde una app web,
// así que ahí se ofrece compartir el enlace y capturar el número a mano.
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import { Modal, PrimaryButton } from "./ui";
import { Icon } from "./icons";
import { APP_URL, gradCss } from "./data";

// ---- Tipos de la Contact Picker API (Android Chrome) ----
interface PickedContact { name?: string[]; tel?: string[] }
interface ContactsManager {
  select(props: string[], opts?: { multiple?: boolean }): Promise<PickedContact[]>;
}
declare global {
  interface Navigator {
    contacts?: ContactsManager;
  }
}

// Enlace para invitar: usa el dominio donde la app esté publicada
// y lleva el código personal del usuario para conectarlos automáticamente
export function inviteLink(inviteCode?: string): string {
  try {
    const o = window.location.origin;
    const base = o.startsWith("http") && !o.includes("localhost") ? o : APP_URL;
    return inviteCode ? `${base}?inv=${inviteCode}` : base;
  } catch { /* sin ventana */
    return inviteCode ? `${APP_URL}?inv=${inviteCode}` : APP_URL;
  }
}

export function inviteText(name?: string, inviteCode?: string): string {
  const url = inviteLink(inviteCode);
  return name
    ? `¡Hola ${name}! Únete a mí en Hey U!, la app para chatear, llamar y compartir con tus contactos. Entra con este enlace: ${url}`
    : `¡Únete a mí en Hey U!, la app para chatear, llamar y compartir con tus contactos. Entra con este enlace: ${url}`;
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent);

// Formato de SMS: iPhone usa &body=, Android usa ?body=
export function smsHref(phone: string, text: string): string {
  const p = phone.replace(/[^\d+]/g, "");
  return isIOS()
    ? `sms:${p}&body=${encodeURIComponent(text)}`
    : `sms:${p}?body=${encodeURIComponent(text)}`;
}

// El enlace de mensajería necesita código de país; si el número tiene 10 dígitos asumimos México (+52)
export function waHref(phone: string, text: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.length === 10) d = "52" + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}

const AVATAR_GRADS: [string, string][] = [
  ["#8b5cf6", "#22d3ee"],
  ["#f97316", "#facc15"],
  ["#22c55e", "#3b82f6"],
  ["#ec4899", "#8b5cf6"],
  ["#3b82f6", "#22d3ee"],
  ["#f43f5e", "#f97316"],
];

interface Invitable { key: string; name: string; phone: string; done: boolean }

const digits = (p: string) => p.replace(/\D/g, "");

export function InviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, addImportedContacts, checkContactsOnHeyU, toast } = useStore();
  const [picked, setPicked] = useState<Invitable[]>([]);
  const [manualName, setManualName] = useState("");
  const [manualTel, setManualTel] = useState("");
  const pickerOk = typeof navigator !== "undefined" && !!navigator.contacts;
  const link = inviteLink(s.me.inviteCode);
  const myCode = s.me.inviteCode;

  const markDone = (key: string) =>
    setPicked((prev) => prev.map((x) => (x.key === key ? { ...x, done: true } : x)));

  const copyLink = async () => {
    try {
      await navigator.clipboard?.writeText(inviteText(undefined, myCode));
      toast("Invitación copiada: pégala en cualquier chat");
    } catch {
      toast("No se pudo copiar automáticamente");
    }
  };

  // Abre la agenda real del teléfono (Android) y guarda los elegidos
  const importPicked = async () => {
    if (!navigator.contacts) return;
    try {
      const sel = await navigator.contacts.select(["name", "tel"], { multiple: true });
      const list = sel
        .map((c) => ({ name: c.name?.[0] ?? "", phone: c.tel?.[0] ?? "" }))
        .filter((c) => c.phone);
      if (list.length === 0) return;
      const existing = new Set(s.contacts.map((c) => digits(c.phone ?? c.handle)));
      const newOnes = list.filter((c) => !existing.has(digits(c.phone)));
      setPicked((prev) => {
        const seen = new Set(prev.map((p) => digits(p.phone)));
        const merged = [...prev];
        for (const c of list) {
          const k = digits(c.phone);
          if (k && !seen.has(k)) {
            seen.add(k);
            merged.push({ key: k, name: c.name || c.phone, phone: c.phone, done: false });
          }
        }
        return merged;
      });
      if (newOnes.length > 0) {
        addImportedContacts(newOnes);
        toast(`${newOnes.length} contacto${newOnes.length === 1 ? "" : "s"} añadido${newOnes.length === 1 ? "" : "s"} a Hey U!`);
        // ¿Alguno ya tiene la app? Se conectan automáticamente
        const found = await checkContactsOnHeyU(newOnes);
        if (found > 0) toast(`${found} ya ${found === 1 ? "está" : "están"} en Hey U! · ya pueden chatear`);
      } else {
        toast("Esos contactos ya estaban en la app");
      }
    } catch {
      toast("No se pudo abrir la agenda");
    }
  };

  const addManual = () => {
    const tel = manualTel.trim();
    if (!tel || digits(tel).length < 7) {
      toast("Escribe un número de teléfono válido");
      return;
    }
    const k = digits(tel);
    setPicked((prev) =>
      prev.some((p) => p.key === k)
        ? prev
        : [...prev, { key: k, name: manualName.trim() || tel, phone: tel, done: false }],
    );
    addImportedContacts([{ name: manualName.trim(), phone: tel }]);
    void checkContactsOnHeyU([{ name: manualName.trim(), phone: tel }]);
    setManualName("");
    setManualTel("");
  };

  const shareAll = async () => {
    const text = inviteText(undefined, myCode);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Hey U!", text });
        return;
      } catch { /* el usuario canceló */ }
    }
    try {
      await navigator.clipboard?.writeText(text);
      toast("Invitación copiada: pégala en tu mensajería o SMS");
    } catch {
      toast("Copia el enlace: " + link);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Invitar amigos" width={420}>
      <p className="text-sm text-dim mb-3">
        Manda la invitación con el enlace de descarga a quien aún no tenga Hey U!.
      </p>

      {/* Enlace de descarga */}
      <div className="bg-surface2 border border-line rounded-2xl p-3 mb-3 flex items-center gap-2">
        <Icon name="link" size={16} className="text-dim shrink-0" />
        <p className="text-xs text-dim flex-1 min-w-0 truncate">{link}</p>
        <button
          onClick={copyLink}
          className="text-[11px] font-bold rounded-full px-3 py-1.5 bg-white/10 shrink-0 active:scale-95 transition"
        >
          Copiar
        </button>
      </div>

      {/* Agenda real */}
      {pickerOk ? (
        <button
          onClick={importPicked}
          className="w-full flex items-center justify-center gap-2 rounded-2xl py-3 font-semibold text-white active:scale-[.97] transition mb-1"
          style={{ background: "var(--accent)" }}
        >
          <Icon name="users" size={18} />
          Elegir de mis contactos
        </button>
      ) : (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 text-xs text-amber-200/90 leading-relaxed">
          Tu navegador no permite abrir la agenda (en iPhone pasa siempre: Apple solo lo
          autoriza en apps instaladas de la App Store). Puedes tocar “Compartir
          invitación” y elegir a quién enviársela, o escribir el número aquí abajo.
        </div>
      )}

      {/* Lista de elegidos */}
      {picked.length > 0 && (
        <div className="bg-surface2 border border-line rounded-2xl p-3 mt-2">
          <p className="text-xs font-bold text-dim uppercase tracking-wide mb-1 px-1">
            Invitar ({picked.length})
          </p>
          {picked.map((p) => (
            <div key={p.key} className="flex items-center gap-2.5 py-2 border-b border-line/60 last:border-0">
              <span
                className="w-9 h-9 rounded-full grid place-items-center text-white text-sm font-bold shrink-0"
                style={{ background: gradCss(AVATAR_GRADS[p.name.charCodeAt(0) % AVATAR_GRADS.length]) }}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{p.name}</p>
                <p className="text-[11px] text-dim truncate">{p.phone}</p>
              </div>
              {p.done ? (
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 shrink-0">
                  <Icon name="check" size={14} stroke={3} /> Invitado
                </span>
              ) : (
                <span className="flex gap-1.5 shrink-0">
                  <a
                    href={smsHref(p.phone, inviteText(p.name.split(" ")[0], myCode))}
                    onClick={() => markDone(p.key)}
                    className="text-[11px] font-bold rounded-full px-3 py-1.5 text-white active:scale-95 transition"
                    style={{ background: "var(--accent)" }}
                  >
                    SMS
                  </a>
                  <a
                    href={waHref(p.phone, inviteText(p.name.split(" ")[0], myCode))}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => markDone(p.key)}
                    className="text-[11px] font-bold rounded-full px-3 py-1.5 bg-emerald-500/90 text-white active:scale-95 transition"
                  >
                    Mensaje
                  </a>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Captura manual */}
      <div className="flex gap-2 mt-3">
        <input
          value={manualName}
          onChange={(e) => setManualName(e.target.value)}
          placeholder="Nombre"
          className="flex-1 min-w-0 bg-surface2 border border-line rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <input
          value={manualTel}
          onChange={(e) => setManualTel(e.target.value)}
          inputMode="tel"
          placeholder="Teléfono"
          className="flex-1 min-w-0 bg-surface2 border border-line rounded-2xl px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <button
          onClick={addManual}
          aria-label="Añadir número"
          className="w-11 h-11 rounded-2xl grid place-items-center text-white shrink-0 active:scale-95 transition"
          style={{ background: "var(--accent)" }}
        >
          <Icon name="plus" size={18} stroke={3} />
        </button>
      </div>

      <PrimaryButton onClick={shareAll} className="w-full mt-4">
        <span className="flex items-center justify-center gap-2">
          <Icon name="share" size={18} />
          Compartir invitación
        </span>
      </PrimaryButton>
    </Modal>
  );
}
