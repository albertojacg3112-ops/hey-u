// Registro de Hey U!: número de celular, verificación por SMS, mayoría de edad (18+),
// aceptación de términos y permisos del teléfono. Mobile-first: se registra desde el celular.
"use client";
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import { HeyULogo, Icon } from "./icons";
import { PrimaryButton } from "./ui";
import { avatarUri } from "./data";
import { openLegal } from "./legal";

type Step = "welcome" | "phone" | "legal" | "code" | "perms" | "profile";

function fmtPhone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

export function Onboarding() {
  const { register, toast } = useStore();
  const [step, setStep] = useState<Step>("welcome");
  const [phone, setPhone] = useState("");
  const [ageOk, setAgeOk] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  const [privOk, setPrivOk] = useState(false);
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [secsLeft, setSecsLeft] = useState(30);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [perms, setPerms] = useState({ notifications: false, contacts: false, camera: false, microphone: false, photos: false, location: false });
  const [syncing, setSyncing] = useState(false);
  const [locating, setLocating] = useState(false);
  const codeRefs = useRef<(HTMLInputElement | null)[]>([]);
  const demoCode = "482913";

  const digits = phone.replace(/\D/g, "");

  // Reenvío de código
  useEffect(() => {
    if (step !== "code" || secsLeft <= 0) return;
    const t = window.setTimeout(() => setSecsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [step, secsLeft]);

  const openSms = () => {
    const appUrl = typeof window !== "undefined" ? window.location.origin : "";
    const body = encodeURIComponent(`¡Únete a Hey U! Chatea, llama y comparte con todos. Descárgala aquí: ${appUrl}`);
    try { window.open(`sms:?&body=${body}`, "_self"); } catch { /* no soportado */ }
    toast("SMS de invitación enviado");
  };

  const requestNotifications = async () => {
    try {
      if ("Notification" in window) {
        const r = await Notification.requestPermission();
        const ok = r === "granted";
        setPerms((p) => ({ ...p, notifications: ok }));
        if (ok) toast("Notificaciones activadas");
        else toast("Puedes activarlas después en Ajustes");
      } else setPerms((p) => ({ ...p, notifications: true }));
    } catch { setPerms((p) => ({ ...p, notifications: true })); }
  };

  const syncContacts = () => {
    setSyncing(true);
    window.setTimeout(() => {
      setPerms((p) => ({ ...p, contacts: true }));
      setSyncing(false);
      toast("8 contactos sincronizados de tu móvil");
    }, 1200);
  };

  // Cámara real (getUserMedia); se libera de inmediato tras conceder
  const requestCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPerms((p) => ({ ...p, camera: true }));
      toast("Cámara lista para fotos, estados y videollamadas");
    } catch {
      setPerms((p) => ({ ...p, camera: false }));
      toast("No se pudo acceder a la cámara; puedes activarla después");
    }
  };

  // Micrófono real (getUserMedia); se libera de inmediato tras conceder
  const requestMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPerms((p) => ({ ...p, microphone: true }));
      toast("Micrófono listo para notas de voz y llamadas");
    } catch {
      setPerms((p) => ({ ...p, microphone: false }));
      toast("No se pudo acceder al micrófono; puedes activarlo después");
    }
  };

  // Galería/fotos: en la demo se concede al confirmar (guardar multimedia)
  const requestPhotos = () => {
    setSyncing(true);
    window.setTimeout(() => {
      setPerms((p) => ({ ...p, photos: true }));
      setSyncing(false);
      toast("Galería lista para guardar fotos y videos");
    }, 700);
  };

  const askLocation = () => {
    setLocating(true);
    const done = (ok: boolean) => { setPerms((p) => ({ ...p, location: ok })); setLocating(false); };
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => done(true),
        () => done(false),
        { timeout: 6000 },
      );
      window.setTimeout(() => setLocating((v) => (v ? false : v)), 7000);
    } else done(true);
  };

  const verify = (arr: string[]) => {
    if (arr.join("").length === 6) {
      window.setTimeout(() => setStep("perms"), 350);
    }
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    const arr = [...code];
    arr[i] = d;
    setCode(arr);
    if (d && i < 5) codeRefs.current[i + 1]?.focus();
    verify(arr);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#0b0b16] flex flex-col overflow-y-auto">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="blob absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-30" style={{ background: "radial-gradient(circle, var(--accent), transparent 70%)" }} />
        <div className="blob absolute bottom-0 -right-24 w-80 h-80 rounded-full blur-3xl opacity-25" style={{ background: "radial-gradient(circle, #ec4899, transparent 70%)", animationDelay: "-7s" }} />
        <div className="blob absolute top-1/4 right-1/4 w-56 h-56 rounded-full blur-3xl opacity-20" style={{ background: "radial-gradient(circle, #22d3ee, transparent 70%)", animationDelay: "-3s" }} />
      </div>

      <div className="relative flex-1 flex flex-col items-center justify-center px-6 py-10 text-center w-full max-w-md mx-auto">
        {step === "welcome" && (
          <div className="fadeup flex flex-col items-center">
            <HeyULogo size={86} className="floaty" />
            <h1 className="text-4xl font-extrabold mt-5 tracking-tight">Hey U<span style={{ color: "var(--accent)" }}>!</span></h1>
            <p className="text-dim mt-2 max-w-xs">Chats, novedades, llamadas, canales y más. Todo en una sola app.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-2 max-w-sm">
              {["Chats", "Novedades", "Llamadas", "Canales", "Ubicación en vivo", "Eventos", "Marketplace"].map((f) => (
                <span key={f} className="text-[11px] font-semibold bg-white/5 border border-line rounded-full px-3 py-1.5 text-dim">{f}</span>
              ))}
            </div>
            <p className="text-[11px] text-dim mt-7 max-w-[260px]">Solo para mayores de 18 años. Se requiere internet o datos móviles.</p>
            <PrimaryButton className="mt-4 w-72" onClick={() => setStep("phone")}>Crear mi cuenta</PrimaryButton>
            <p className="text-[11px] text-dim mt-4 max-w-[250px]">Se enviará un SMS a contactos que no tengan la app, solo cuando tú lo pidas.</p>
          </div>
        )}

        {step === "phone" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="phone" size={22} /></span>
            <h2 className="text-2xl font-bold">¿Cuál es tu número?</h2>
            <p className="text-sm text-dim mt-1">Te enviaremos un código por SMS para verificarlo.</p>
            <div className="flex items-center gap-2 mt-6 w-72">
              <span className="bg-surface border border-line rounded-2xl px-3 py-3.5 text-sm font-semibold flex items-center gap-1.5 shrink-0">
                <span className="text-base">🇲🇽</span> +52
              </span>
              <input
                value={fmtPhone(phone)}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && digits.length === 10) setStep("legal"); }}
                inputMode="numeric" placeholder="10 dígitos" autoFocus
                className="flex-1 bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-base focus:border-white/30 placeholder:text-dim"
              />
            </div>
            <p className="text-[11px] text-dim mt-3 max-w-[260px]">Tu número solo se usa para crear tu cuenta y que tus contactos te encuentren. Nunca se muestra públicamente.</p>
            <PrimaryButton className="mt-6 w-72" disabled={digits.length !== 10} onClick={() => setStep("legal")}>
              Continuar
            </PrimaryButton>
            <button onClick={() => setStep("welcome")} className="mt-4 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Volver</button>
          </div>
        )}

        {step === "legal" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="shield" size={22} /></span>
            <h2 className="text-2xl font-bold">Antes de empezar</h2>
            <div className="w-full bg-surface border border-line rounded-3xl p-4 mt-5 text-left space-y-3.5">
              <div role="button" tabIndex={0} className="flex items-start gap-3 cursor-pointer select-none" onClick={() => setAgeOk(!ageOk)}>
                <span className={`w-6 h-6 rounded-lg border-2 grid place-items-center shrink-0 mt-0.5 ${ageOk ? "border-transparent" : "border-white/30"}`} style={ageOk ? { background: "var(--accent)" } : undefined}>
                  {ageOk && <Icon name="check" size={14} stroke={3} />}
                </span>
                <span className="text-sm leading-snug">Confirmo que soy <b>mayor de 18 años</b>. Hey U! no está dirigida a menores.</span>
              </div>
              <div className="border-t border-line" />
              <div role="button" tabIndex={0} className="flex items-start gap-3 cursor-pointer select-none" onClick={() => setTermsOk(!termsOk)}>
                <span className={`w-6 h-6 rounded-lg border-2 grid place-items-center shrink-0 mt-0.5 ${termsOk ? "border-transparent" : "border-white/30"}`} style={termsOk ? { background: "var(--accent)" } : undefined}>
                  {termsOk && <Icon name="check" size={14} stroke={3} />}
                </span>
                <span className="text-sm leading-snug">
                  Acepto los <button className="underline font-semibold" style={{ color: "var(--accent)" }} onClick={(e) => { e.stopPropagation(); openLegal("terminos"); }}>Términos y Condiciones</button>
                </span>
              </div>
              <div role="button" tabIndex={0} className="flex items-start gap-3 cursor-pointer select-none" onClick={() => setPrivOk(!privOk)}>
                <span className={`w-6 h-6 rounded-lg border-2 grid place-items-center shrink-0 mt-0.5 ${privOk ? "border-transparent" : "border-white/30"}`} style={privOk ? { background: "var(--accent)" } : undefined}>
                  {privOk && <Icon name="check" size={14} stroke={3} />}
                </span>
                <span className="text-sm leading-snug">
                  Acepto la <button className="underline font-semibold" style={{ color: "var(--accent)" }} onClick={(e) => { e.stopPropagation(); openLegal("privacidad"); }}>Política de Privacidad y Datos</button>
                </span>
              </div>
            </div>
            <p className="text-[11px] text-dim mt-3 max-w-[280px]">La ubicación se pedirá solo una vez para mostrarte gente cerca; después puedes desactivarla.</p>
            <PrimaryButton className="mt-5 w-72" disabled={!ageOk || !termsOk || !privOk}
              onClick={() => { setSecsLeft(30); setStep("code"); }}>
              Aceptar y continuar
            </PrimaryButton>
            <button onClick={() => setStep("phone")} className="mt-4 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Volver</button>
          </div>
        )}

        {step === "code" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="chat" size={22} /></span>
            <h2 className="text-2xl font-bold">Escribe el código SMS</h2>
            <p className="text-sm text-dim mt-1">Enviamos un SMS de 6 dígitos al<br /><b className="text-ink">+52 {fmtPhone(phone)}</b></p>
            <div className="flex gap-2 mt-6">
              {code.map((d, i) => (
                <input
                  key={i} ref={(el) => { codeRefs.current[i] = el; }}
                  value={d}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Backspace" && !code[i] && i > 0) codeRefs.current[i - 1]?.focus(); }}
                  inputMode="numeric" maxLength={1} autoFocus={i === 0}
                  className="w-11 h-13 py-3 bg-surface border border-line rounded-xl text-center text-lg font-bold outline-none focus:border-white/40"
                  style={{ width: 44, height: 52 }}
                />
              ))}
            </div>
            <div className="mt-4 bg-amber-400/10 border border-amber-400/30 rounded-2xl px-4 py-2.5 text-[12px] text-amber-200">
              Modo demo: tu código es <b className="font-mono tracking-widest">{demoCode}</b>
            </div>
            <button
              onClick={() => { setCode(["", "", "", "", "", ""]); setSecsLeft(30); toast("Reenviamos el código por SMS"); }}
              disabled={secsLeft > 0}
              className="mt-4 text-sm text-dim underline underline-offset-4 disabled:opacity-40">
              {secsLeft > 0 ? `Reenviar código en ${secsLeft}s` : "Reenviar código"}
            </button>
            <button onClick={() => setStep("legal")} className="mt-3 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Cambiar número</button>
          </div>
        )}

        {step === "perms" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="shield" size={22} /></span>
            <h2 className="text-2xl font-bold">Permisos del teléfono</h2>
            <p className="text-sm text-dim mt-1 max-w-[300px]">Hey U! necesita estos permisos para chatear, llamar y compartir. Los puedes cambiar después en Ajustes.</p>
            <div className="w-full bg-surface border border-line rounded-3xl mt-5 divide-y divide-line text-left">
              <PermRow icon="bell" title="Notificaciones" desc="Mensajes, grupos y llamadas"
                ok={perms.notifications} onAsk={requestNotifications} />
              <PermRow icon="users" title="Contactos" desc="Para chatear con tu agenda del móvil"
                ok={perms.contacts} onAsk={syncContacts} loading={syncing} />
              <PermRow icon="camera" title="Cámara" desc="Fotos, estados y videollamadas"
                ok={perms.camera} onAsk={requestCamera} />
              <PermRow icon="mic" title="Micrófono" desc="Notas de voz y llamadas"
                ok={perms.microphone} onAsk={requestMic} />
              <PermRow icon="image" title="Fotos y galería" desc="Guardar y enviar multimedia"
                ok={perms.photos} onAsk={requestPhotos} />
              <PermRow icon="pin" title="Ubicación" desc="Solo para gente cerca y ubicación en vivo"
                ok={perms.location} onAsk={askLocation} loading={locating} optional />
            </div>
            <p className="text-[11px] text-dim mt-3 max-w-[300px]">Puedes omitir cualquiera y activarlo después en Ajustes › Permisos.</p>
            <PrimaryButton className="mt-5 w-72" onClick={() => setStep("profile")}>Continuar</PrimaryButton>
            <button onClick={() => setStep("profile")} className="mt-3 text-sm text-dim underline underline-offset-4">Omitir por ahora</button>
          </div>
        )}

        {step === "profile" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="user" size={22} /></span>
            <h2 className="text-2xl font-bold">¿Cómo te llamas?</h2>
            <p className="text-sm text-dim mt-1">Así te verán tus contactos.</p>
            <input
              value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) register({ phone: "+52 " + fmtPhone(phone), name, permissions: perms }); }}
              placeholder="Tu nombre" autoFocus
              className="mt-6 w-72 bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-center text-base focus:border-white/30 placeholder:text-dim"
            />
            <div className="flex gap-2 mt-3">
              {["Disponible", "En el rollo", "Solo Hey U!", "Ocupado"].map((st) => (
                <button key={st} onClick={() => setName((n) => n || name)} className="hidden" />
              ))}
            </div>
            <PrimaryButton className="mt-4 w-72" disabled={!name.trim()}
              onClick={() => register({ phone: "+52 " + fmtPhone(phone), name, permissions: perms })}>
              ¡Empezar a usar Hey U!
            </PrimaryButton>
            <p className="text-[11px] text-dim mt-4 max-w-[260px]">
              Al continuar, se creará tu cuenta con el número +52 {fmtPhone(phone)}. Tu foto se puede cambiar después.
            </p>
            {photo && <img src={photo || avatarUri(name || "U", ["#8b5cf6", "#ec4899"])} alt="preview" className="hidden" />}
          </div>
        )}
      </div>

      <button onClick={openSms} className="hidden" />
    </div>
  );
}

function PermRow({ icon, title, desc, ok, onAsk, loading, optional }: {
  icon: string; title: string; desc: string; ok: boolean; onAsk: () => void; loading?: boolean; optional?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 p-3.5">
      <span className="w-10 h-10 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name={icon} size={19} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{title}{optional && <span className="text-dim font-normal"> · opcional</span>}</p>
        <p className="text-[11px] text-dim">{desc}</p>
      </div>
      {ok ? (
        <span className="text-[11px] font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/30 rounded-full px-2.5 py-1 flex items-center gap-1">
          <Icon name="check" size={11} stroke={3} /> Activo
        </span>
      ) : (
        <button onClick={onAsk} disabled={loading}
          className="text-xs font-semibold rounded-full px-3 py-1.5 active:scale-95 transition text-white"
          style={{ background: "var(--accent)" }}>
          {loading ? "Sincronizando…" : "Permitir"}
        </button>
      )}
    </div>
  );
}
