// Registro de Hey U!: cuentas REALES con Firebase Auth.
// Correo + contraseña (gratis) o teléfono con SMS real (si el admin activa Blaze).
// Mayoría de edad (18+), términos y permisos del teléfono. Mobile-first.
"use client";
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import { HeyULogo, Icon } from "./icons";
import { PrimaryButton } from "./ui";
import { openLegal } from "./legal";
import { phoneReady, registerEmail, loginEmail, resetPassword, startPhoneAuth, confirmPhoneCode } from "./cloud";
import type { ConfirmationResult } from "firebase/auth";

type Step = "welcome" | "account" | "legal" | "code" | "perms" | "profile";
type Mode = "email" | "phone";

function fmtPhone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

function authErrorText(e: any): string {
  const code = String(e?.code ?? "");
  if (code.includes("email-already-in-use")) return "Ese correo ya tiene una cuenta. Usa «Ya tengo cuenta» para entrar.";
  if (code.includes("invalid-email")) return "El correo no tiene un formato válido.";
  if (code.includes("weak-password")) return "La contraseña necesita al menos 6 caracteres.";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "Correo o contraseña incorrectos.";
  if (code.includes("too-many-requests")) return "Demasiados intentos. Espera un momento y vuelve a intentar.";
  if (code.includes("invalid-phone-number")) return "El número de teléfono no es válido.";
  if (code.includes("invalid-verification-code")) return "El código no es correcto. Revísalo e intenta de nuevo.";
  if (code.includes("sms-quota-exceeded")) return "Se alcanzó el límite diario de SMS. Intenta mañana o entra con correo.";
  if (code.includes("network")) return "Sin internet. Revisa tu conexión.";
  if (code.includes("operation-not-allowed")) return "Este método de registro no está activado todavía.";
  return e?.message?.replace("Firebase: ", "") ?? "Ocurrió un error. Intenta de nuevo.";
}

export function Onboarding() {
  const { register, loginExisting, addImportedContacts, checkContactsOnHeyU, toast } = useStore();
  const [step, setStep] = useState<Step>("welcome");
  const [mode, setMode] = useState<Mode>("email");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [isLogin, setIsLogin] = useState(false);
  const [phone, setPhone] = useState("");
  const [ageOk, setAgeOk] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  const [privOk, setPrivOk] = useState(false);
  const [mkOk, setMkOk] = useState(false);
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [secsLeft, setSecsLeft] = useState(60);
  const [name, setName] = useState("");
  const [perms, setPerms] = useState({ notifications: false, contacts: false, camera: false, microphone: false, photos: false, location: false });
  const [syncing, setSyncing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [conf, setConf] = useState<ConfirmationResult | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const codeRefs = useRef<(HTMLInputElement | null)[]>([]);

  const digits = phone.replace(/\D/g, "");

  // Reenvío de código
  useEffect(() => {
    if (step !== "code" || secsLeft <= 0) return;
    const t = window.setTimeout(() => setSecsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [step, secsLeft]);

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

  // CONTACTOS REALES: Contact Picker API (Chrome/Android). En iOS se usa
  // la agenda como respaldo manual desde Ajustes. Solo se leen nombre y
  // teléfono del contacto; nada se sube en claro (solo hash para el match).
  const syncContacts = async () => {
    const nav = navigator as any;
    if (nav.contacts && typeof nav.contacts.select === "function") {
      try {
        setSyncing(true);
        const picked = await nav.contacts.select(["name", "tel"], { multiple: true });
        const list: { name: string; phone: string }[] = [];
        for (const c of picked ?? []) {
          const nm = Array.isArray(c.name) ? c.name[0] : c.name;
          const tel = Array.isArray(c.tel) ? c.tel[0] : c.tel;
          if (nm && tel) list.push({ name: nm, phone: tel });
        }
        setPerms((p) => ({ ...p, contacts: true }));
        setSyncing(false);
        if (list.length > 0) {
          addImportedContacts(list);
          const found = await checkContactsOnHeyU(list).catch(() => 0);
          toast(found > 0 ? `Contacts sincronizados: ${found} ya usan Hey U!` : `${list.length} contactos sincronizados`);
        } else toast("Permiso de contactos concedido");
      } catch {
        setSyncing(false);
        toast("No se pudo abrir tu agenda; puedes agregar contactos después");
      }
    } else {
      // Navegador sin Contact Picker (iOS Safari): la app sigue sin él.
      setSyncing(true);
      window.setTimeout(() => { setPerms((p) => ({ ...p, contacts: true })); setSyncing(false); toast("Podrás importar contactos al abrir la app"); }, 500);
    }
  };

  const requestCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPerms((p) => ({ ...p, camera: true }));
      toast("Cámara lista para fotos y estados");
    } catch {
      setPerms((p) => ({ ...p, camera: false }));
      toast("No se pudo acceder a la cámara; puedes activarla después");
    }
  };

  const requestMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPerms((p) => ({ ...p, microphone: true }));
      toast("Micrófono listo para notas de voz");
    } catch {
      setPerms((p) => ({ ...p, microphone: false }));
      toast("No se pudo acceder al micrófono; puedes activarlo después");
    }
  };

  // GALERÍA REAL: abrir el selector de archivos del sistema. En iOS/Android
  // esto dispara el permiso de fotos del sistema operativo.
  const requestPhotos = () => { galleryRef.current?.click(); };

  const onGalleryPick = () => {
    setPerms((p) => ({ ...p, photos: true }));
    toast("Galería lista para enviar y guardar fotos");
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

  // ---------- Autenticación real ----------
  const finishEmailRegister = async () => {
    setBusy(true); setErr("");
    try {
      await registerEmail(email, pass);
      setStep("perms");
    } catch (e) { setErr(authErrorText(e)); }
    setBusy(false);
  };

  const doLogin = async () => {
    setBusy(true); setErr("");
    try {
      const { uid } = await loginEmail(email, pass);
      await loginExisting(uid, email.trim().toLowerCase());
    } catch (e) { setErr(authErrorText(e)); }
    setBusy(false);
  };

  const doReset = async () => {
    setBusy(true); setErr("");
    try {
      await resetPassword(email);
      toast("Te enviamos un correo para restablecer tu contraseña");
      setErr("");
    } catch (e) { setErr(authErrorText(e)); }
    setBusy(false);
  };

  const sendPhoneCode = async () => {
    setBusy(true); setErr("");
    try {
      const c = await startPhoneAuth("+52" + digits);
      setConf(c);
      setSecsLeft(60);
      setStep("code");
    } catch (e) { setErr(authErrorText(e)); }
    setBusy(false);
  };

  const resendPhoneCode = async () => {
    setCode(["", "", "", "", "", ""]);
    await sendPhoneCode();
  };

  const checkCode = async (arr: string[]) => {
    const joined = arr.join("");
    if (joined.length !== 6 || !conf) return;
    setBusy(true); setErr("");
    try {
      await confirmPhoneCode(conf, joined);
      setStep("perms");
    } catch (e) { setErr(authErrorText(e)); setCode(["", "", "", "", "", ""]); }
    setBusy(false);
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    const arr = [...code];
    arr[i] = d;
    setCode(arr);
    if (d && i < 5) codeRefs.current[i + 1]?.focus();
    void checkCode(arr);
  };

  const finishProfile = async () => {
    setBusy(true); setErr("");
    try {
      await register({
        name,
        permissions: perms,
        email: mode === "email" ? email.trim().toLowerCase() : undefined,
        phone: mode === "phone" ? "+52 " + fmtPhone(phone) : undefined,
        marketingOptIn: mkOk,
      });
    } catch (e) { setErr(authErrorText(e)); }
    setBusy(false);
  };

  const legalOk = ageOk && termsOk && privOk;

  return (
    <div className="fixed inset-0 z-[100] bg-[#0b0b16] flex flex-col overflow-y-auto">
      {/* Contenedor invisible para el reCAPTCHA de Firebase (teléfono) */}
      <div id="recaptcha-slot" />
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
            <p className="text-dim mt-2 max-w-xs">La red social real: tu Wyless, tu Blynk, tus historias y tus Zyless. Todo en una sola app.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-2 max-w-sm">
              {["Wyless", "Historias", "Blynk", "Zyless", "Flint", "Eventos"].map((f) => (
                <span key={f} className="text-[11px] font-semibold bg-white/5 border border-line rounded-full px-3 py-1.5 text-dim">{f}</span>
              ))}
            </div>
            <p className="text-[11px] text-dim mt-7 max-w-[260px]">Solo para mayores de 18 años. Se requiere internet o datos móviles.</p>
            <PrimaryButton className="mt-4 w-72" onClick={() => setStep("account")}>Crear mi cuenta</PrimaryButton>
            <button onClick={() => { setIsLogin(true); setMode("email"); setStep("account"); }} className="mt-3 text-sm font-semibold" style={{ color: "var(--accent)" }}>
              Ya tengo cuenta — Entrar
            </button>
            <p className="text-[11px] text-dim mt-4 max-w-[250px]">Tus chats y publicaciones se sincronizan en la nube: verás a tus amigos en tiempo real.</p>
            <p className="text-[10px] text-dim mt-3">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
          </div>
        )}

        {step === "account" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name={isLogin ? "user" : "shield"} size={22} /></span>
            <h2 className="text-2xl font-bold">{isLogin ? "Bienvenido de vuelta" : "¿Cómo entras a Hey U!?"}</h2>
            <p className="text-sm text-dim mt-1">{isLogin ? "Entra con tu correo y contraseña." : "Elige cómo crear tu cuenta real."}</p>

            {!isLogin && phoneReady() && (
              <div className="flex gap-2 mt-5 w-72">
                <button onClick={() => { setMode("email"); setErr(""); }}
                  className={`flex-1 rounded-2xl py-2.5 text-sm font-semibold border transition ${mode === "email" ? "border-transparent text-white" : "border-line text-dim"}`}
                  style={mode === "email" ? { background: "var(--accent)" } : undefined}>Correo</button>
                <button onClick={() => { setMode("phone"); setErr(""); }}
                  className={`flex-1 rounded-2xl py-2.5 text-sm font-semibold border transition ${mode === "phone" ? "border-transparent text-white" : "border-line text-dim"}`}
                  style={mode === "phone" ? { background: "var(--accent)" } : undefined}>Teléfono</button>
              </div>
            )}

            {mode === "email" && (
              <div className="w-72 mt-5 space-y-2.5">
                <input
                  value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { void (isLogin ? doLogin() : setStep("legal")); } }}
                  type="email" placeholder="tu@correo.com" autoFocus autoComplete="email"
                  className="w-full bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-base focus:border-white/30 placeholder:text-dim"
                />
                <input
                  value={pass} onChange={(e) => { setPass(e.target.value); setErr(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { void (isLogin ? doLogin() : setStep("legal")); } }}
                  type="password" placeholder="Contraseña (mínimo 6)" autoComplete={isLogin ? "current-password" : "new-password"}
                  className="w-full bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-base focus:border-white/30 placeholder:text-dim"
                />
              </div>
            )}

            {mode === "phone" && (
              <div className="flex items-center gap-2 mt-5 w-72">
                <span className="bg-surface border border-line rounded-2xl px-3 py-3.5 text-sm font-semibold flex items-center gap-1.5 shrink-0">
                  <span className="text-base">🇲🇽</span> +52
                </span>
                <input
                  value={fmtPhone(phone)}
                  onChange={(e) => { setPhone(e.target.value); setErr(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && digits.length === 10) setStep("legal"); }}
                  inputMode="numeric" placeholder="10 dígitos" autoFocus
                  className="flex-1 bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-base focus:border-white/30 placeholder:text-dim"
                />
              </div>
            )}

            {err && <p className="mt-3 text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2 max-w-[280px]">{err}</p>}

            {mode === "email" && !isLogin && (
              <PrimaryButton className="mt-5 w-72" disabled={!email.includes("@") || pass.length < 6 || busy}
                onClick={() => setStep("legal")}>
                {busy ? "Un momento…" : "Continuar"}
              </PrimaryButton>
            )}
            {mode === "email" && isLogin && (
              <PrimaryButton className="mt-5 w-72" disabled={!email.includes("@") || pass.length < 6 || busy}
                onClick={doLogin}>
                {busy ? "Entrando…" : "Entrar"}
              </PrimaryButton>
            )}
            {mode === "email" && isLogin && (
              <button onClick={doReset} disabled={busy || !email.includes("@")} className="mt-2 text-[12px] text-dim underline underline-offset-4 disabled:opacity-40">
                Olvidé mi contraseña
              </button>
            )}
            {mode === "phone" && (
              <PrimaryButton className="mt-5 w-72" disabled={digits.length !== 10 || busy}
                onClick={() => setStep("legal")}>
                Continuar
              </PrimaryButton>
            )}

            <button onClick={() => { setIsLogin(!isLogin); setErr(""); }} className="mt-4 text-sm text-dim">
              {isLogin ? "¿Primera vez? Crear una cuenta nueva" : "¿Ya tienes cuenta? Entrar"}
            </button>
            <button onClick={() => setStep("welcome")} className="mt-2 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Volver</button>
            {!isLogin && mode === "email" && (
              <p className="text-[11px] text-dim mt-4 max-w-[260px]">Tu correo solo se usa para tu cuenta. Nadie de la app lo ve.</p>
            )}
            {!isLogin && mode === "phone" && (
              <p className="text-[11px] text-dim mt-4 max-w-[260px]">Tu número solo se usa para que tus contactos te encuentren. Nunca se muestra públicamente.</p>
            )}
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
              <div className="border-t border-line" />
              <div role="button" tabIndex={0} className="flex items-start gap-3 cursor-pointer select-none" onClick={() => setMkOk(!mkOk)}>
                <span className={`w-6 h-6 rounded-lg border-2 grid place-items-center shrink-0 mt-0.5 ${mkOk ? "border-transparent" : "border-white/30"}`} style={mkOk ? { background: "var(--accent)" } : undefined}>
                  {mkOk && <Icon name="check" size={14} stroke={3} />}
                </span>
                <span className="text-sm leading-snug">
                  Quiero recibir <b>ofertas y promociones</b> de Hey U! <span className="text-dim">(opcional)</span>
                </span>
              </div>
            </div>
            <p className="text-[11px] text-dim mt-3 max-w-[280px]">Tu aceptación queda registrada con fecha y versión del documento. Puedes revocar el consentimiento de marketing en Ajustes.</p>
            {err && <p className="mt-3 text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2 max-w-[280px]">{err}</p>}
            <PrimaryButton className="mt-5 w-72" disabled={!legalOk || busy}
              onClick={() => {
                if (mode === "email" && !isLogin) void finishEmailRegister();
                else if (mode === "phone") void sendPhoneCode();
              }}>
              {busy ? "Creando tu cuenta…" : "Aceptar y continuar"}
            </PrimaryButton>
            <button onClick={() => setStep("account")} className="mt-4 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Volver</button>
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
            {err && <p className="mt-3 text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2 max-w-[280px]">{err}</p>}
            <button
              onClick={() => { void resendPhoneCode(); }}
              disabled={secsLeft > 0 || busy}
              className="mt-4 text-sm text-dim underline underline-offset-4 disabled:opacity-40">
              {secsLeft > 0 ? `Reenviar código en ${secsLeft}s` : "Reenviar código"}
            </button>
            <button onClick={() => setStep("account")} className="mt-3 text-sm text-dim flex items-center gap-1.5"><Icon name="left" size={14} /> Cambiar número</button>
          </div>
        )}

        {step === "perms" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="shield" size={22} /></span>
            <h2 className="text-2xl font-bold">Permisos del teléfono</h2>
            <p className="text-sm text-dim mt-1 max-w-[300px]">Hey U! necesita estos permisos para chatear y compartir. Los puedes cambiar después en Ajustes.</p>
            <div className="w-full bg-surface border border-line rounded-3xl mt-5 divide-y divide-line text-left">
              <PermRow icon="bell" title="Notificaciones" desc="Mensajes, grupos y eventos"
                ok={perms.notifications} onAsk={requestNotifications} />
              <PermRow icon="users" title="Contactos" desc="Para encontrar a tus amigos e invitarlos"
                ok={perms.contacts} onAsk={syncContacts} loading={syncing} />
              <PermRow icon="camera" title="Cámara" desc="Fotos, estados y videollamadas"
                ok={perms.camera} onAsk={requestCamera} />
              <PermRow icon="mic" title="Micrófono" desc="Notas de voz y llamadas"
                ok={perms.microphone} onAsk={requestMic} />
              <PermRow icon="image" title="Fotos y galería" desc="Guardar y enviar multimedia"
                ok={perms.photos} onAsk={requestPhotos} />
              <PermRow icon="pin" title="Ubicación" desc="Solo para Flint y ubicación en vivo"
                ok={perms.location} onAsk={askLocation} loading={locating} optional />
            </div>
            <p className="text-[11px] text-dim mt-3 max-w-[300px]">Puedes omitir cualquiera y activarlo después en Ajustes › Permisos.</p>
            <PrimaryButton className="mt-5 w-72" onClick={() => setStep("profile")}>Continuar</PrimaryButton>
            <button onClick={() => setStep("profile")} className="mt-3 text-sm text-dim underline underline-offset-4">Omitir por ahora</button>
          </div>
        )}

        {/* Input real de galería (dispara el permiso del sistema en móvil) */}
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onGalleryPick} />

        {step === "profile" && (
          <div className="fadeup w-full flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl grad grid place-items-center text-white mb-4"><Icon name="user" size={22} /></span>
            <h2 className="text-2xl font-bold">¿Cómo te llamas?</h2>
            <p className="text-sm text-dim mt-1">Así te verán tus amigos.</p>
            <input
              value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) void finishProfile(); }}
              placeholder="Tu nombre" autoFocus
              className="mt-6 w-72 bg-surface border border-line rounded-2xl px-4 py-3.5 outline-none text-center text-base focus:border-white/30 placeholder:text-dim"
            />
            {err && <p className="mt-3 text-[12px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2 max-w-[280px]">{err}</p>}
            <PrimaryButton className="mt-4 w-72" disabled={!name.trim() || busy}
              onClick={() => void finishProfile()}>
              {busy ? "Creando tu cuenta…" : "¡Empezar a usar Hey U!"}
            </PrimaryButton>
            <p className="text-[11px] text-dim mt-4 max-w-[260px]">
              {mode === "email"
                ? `Tu cuenta real se crea con el correo ${email}.`
                : `Tu cuenta real se crea con el número +52 ${fmtPhone(phone)}.`} Tu foto se puede cambiar después.
            </p>
          </div>
        )}
      </div>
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
          {loading ? "Un momento…" : "Permitir"}
        </button>
      )}
    </div>
  );
}
