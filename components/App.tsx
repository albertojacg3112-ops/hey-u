// Shell principal de Hey U!: navegación, encabezado, registro y PWA
"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StoreProvider, useStore } from "./store";
import { ChatList, ChatView } from "./chats";
import { StoriesTab, StoryViewer } from "./stories";
import { FeedTab } from "./feed";
import { ChannelsTab, ChannelView } from "./channels";
import { CallsTab, CallOverlay } from "./calls";
import { ProfileSheet } from "./profile";
import { SettingsScreen } from "./settings";
import { Onboarding } from "./onboarding";
import { LegalViewer } from "./legal";
import CameraCapture from "./camera";
import { Avatar, PrimaryButton } from "./ui";
import { HeyULogo, Icon } from "./icons";
import { Tour } from "./guide";
import { fbConfigured } from "./firebase-config";
import { AutoRepairBoundary, Watchdog, ConnectionBanner } from "./autorepair";
import { PlusSheet } from "./creator";
import { AdminPanel } from "./admin";
import { GoldWallet, useMyGold } from "./gifts";
import { signOutCloud } from "./cloud";

export default function App() {
  return (
    <StoreProvider>
      {/* AGENTE AUTORREPARADOR: si un error de render tumba la app,
          se repara sola o muestra la pantalla amable con recarga automática */}
      <AutoRepairBoundary>
        <Shell />
      </AutoRepairBoundary>
    </StoreProvider>
  );
}

// Secciones principales de Hey U!: Wyless (mensajería), Novedades (historias),
// Blynk (videos y publicaciones), Zyless (canales) y Llamadas.
const TABS: { id: "chats" | "stories" | "feed" | "channels" | "calls"; icon: string; label: string }[] = [
  { id: "chats", icon: "chat", label: "Wyless" },
  { id: "stories", icon: "status", label: "Novedades" },
  { id: "feed", icon: "film", label: "Blynk" },
  { id: "channels", icon: "radio", label: "Zyless" },
  { id: "calls", icon: "phone", label: "Llamadas" },
];

function Shell() {
  const store = useStore();
  const { s, tab, setTab, openChatId, openChannelId, storyView, camera, call, profileOpen } = store;
  const [offline, setOffline] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const gold = useMyGold();

  // Registrar service worker
  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      // Cuando entra una versión nueva, la app se recarga sola UNA vez:
      // así todos reciben siempre la versión más reciente sin tocar nada.
      let recargado = false;
      const onCtrl = () => {
        if (recargado) return;
        recargado = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener("controllerchange", onCtrl);
      return () => navigator.serviceWorker.removeEventListener("controllerchange", onCtrl);
    }
  }, []);

  // Vigilante global: errores JS, red y resincronización automática
  const onStatus = useCallback((off: boolean) => setOffline(off), []);

  // Aperturas remotas del panel de administrador y del monedero
  useEffect(() => {
    const onAdmin = () => setAdminOpen(true);
    const onWallet = () => setWalletOpen(true);
    window.addEventListener("heyu-admin", onAdmin);
    window.addEventListener("heyu-wallet", onWallet);
    return () => { window.removeEventListener("heyu-admin", onAdmin); window.removeEventListener("heyu-wallet", onWallet); };
  }, []);

  const unreadTotal = useMemo(() => s.chats.reduce((acc, c) => acc + c.unread, 0), [s.chats]);
  const headerTitle = TABS.find((t) => t.id === tab)?.label ?? "Hey U!";

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--bg)]">
      {/* Barra lateral (escritorio) */}
      <aside className="hidden lg:flex w-[240px] shrink-0 flex-col border-r border-line bg-surface/40">
        <div className="flex items-center gap-2.5 px-5 pt-6 pb-5">
          <HeyULogo size={34} />
          <span className="text-xl font-extrabold tracking-tight">Hey U<span style={{ color: "var(--accent)" }}>!</span></span>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {TABS.map((t) => (
            <React.Fragment key={t.id}>
              {t.id === "channels" && (
                <button onClick={() => setPlusOpen(true)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition ${plusOpen ? "text-white bg-white/10" : "text-dim hover:bg-white/5 hover:text-ink"}`}>
                  <span className="w-7 h-7 rounded-xl grad grid place-items-center text-white"><Icon name="plus" size={16} /></span>
                  Crear
                </button>
              )}
              <button onClick={() => { setTab(t.id); store.openChat(null); store.openChannel(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition ${tab === t.id ? "text-white bg-white/10" : "text-dim hover:bg-white/5 hover:text-ink"}`}>
                <Icon name={t.icon} size={20} />
                {t.label}
                {t.id === "chats" && unreadTotal > 0 && (
                  <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-white grid place-items-center" style={{ background: "var(--accent)" }}>
                    {unreadTotal}
                  </span>
                )}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <button onClick={() => store.setProfileOpen(true)} className="m-3 flex items-center gap-3 p-3 rounded-2xl bg-surface border border-line text-left hover:bg-white/5 transition">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={38} />
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">{s.me.name || "Invitado"}</p>
            <p className="text-[11px] text-dim truncate">{s.me.status}</p>
          </div>
        </button>
      </aside>

      {/* Columna principal */}
      <main className="flex-1 relative flex flex-col overflow-hidden">
        {/* Encabezado móvil */}
        <header className="glass lg:hidden border-b border-line flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3 z-30">
          <HeyULogo size={26} />
          <span className="font-extrabold text-lg tracking-tight">Hey U<span style={{ color: "var(--accent)" }}>!</span></span>
          <span className="ml-1 text-dim text-sm font-medium hidden xs:block">{headerTitle}</span>
          <div className="flex-1" />
          <button
            onClick={() => store.openCamera({ mode: "photo", allowSwitch: true, maxDurationSec: 5, onCapture: (r) => store.addStoryItem({ kind: r.kind === "video" ? "video" : "image", src: r.src }) })}
            className="p-2.5 rounded-full hover:bg-white/10 text-dim" aria-label="Cámara">
            <Icon name="camera" size={21} />
          </button>
          <button onClick={() => store.setProfileOpen(true)} aria-label="Mi perfil">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={34} />
          </button>
        </header>

        {/* Contenido por pestaña */}
        <div className="flex-1 relative overflow-hidden">
          <div className={tab === "chats" ? "absolute inset-0 flex flex-col lg:pr-[0px]" : "hidden"}><ChatList /></div>
          <div className={tab === "stories" ? "absolute inset-0 flex flex-col" : "hidden"}><StoriesTab /></div>
          <div className={tab === "feed" ? "absolute inset-0 flex flex-col overflow-y-auto" : "hidden"}><FeedTab /></div>
          <div className={tab === "channels" ? "absolute inset-0 flex flex-col" : "hidden"}><ChannelsTab /></div>
          <div className={tab === "calls" ? "absolute inset-0 flex flex-col overflow-y-auto" : "hidden"}><CallsTab /></div>
        </div>

        {/* Navegación inferior (móvil): el botón "+" al centro */}
        <nav className="lg:hidden glass border-t border-line flex items-stretch justify-around pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)] z-30 relative">
          {TABS.slice(0, 2).map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 px-1.5 py-1 relative transition ${tab === t.id ? "" : "text-dim"}`}
              style={tab === t.id ? { color: "var(--accent)" } : undefined}>
              <span className="relative">
                <Icon name={t.icon} size={22} fill={tab === t.id && t.id === "stories"} />
                {t.id === "chats" && unreadTotal > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold text-white grid place-items-center bg-rose-500">
                    {unreadTotal > 99 ? "99+" : unreadTotal}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-medium">{t.label}</span>
            </button>
          ))}
          {/* Botón central "+" */}
          <button onClick={() => setPlusOpen(true)} aria-label="Crear" className="flex flex-col items-center justify-start px-2 pt-0.5">
            <span className="w-10 h-10 rounded-2xl grad grid place-items-center text-white shadow-lg -mt-2">
              <Icon name="plus" size={22} />
            </span>
            <span className="text-[10px] font-bold text-dim">Crear</span>
          </button>
          {TABS.slice(2).map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex flex-col items-center gap-0.5 px-1.5 py-1 relative transition ${tab === t.id ? "" : "text-dim"}`}
              style={tab === t.id ? { color: "var(--accent)" } : undefined}>
              <Icon name={t.icon} size={22} />
              <span className="text-[10px] font-medium whitespace-nowrap">{t.label}</span>
            </button>
          ))}
        </nav>
      </main>

      {/* Paneles superpuestos */}
      {gold?.banned && <BannedOverlay />}
      {openChatId && <ChatView chatId={openChatId} />}
      {openChannelId && <ChannelView channelId={openChannelId} />}
      {storyView && <StoryViewer />}
      {camera && <CameraCapture />}
      {call && <CallOverlay />}
      {profileOpen && <ProfileSheet />}
      {plusOpen && <PlusSheet onClose={() => setPlusOpen(false)} />}
      {adminOpen && <AdminPanel onClose={() => setAdminOpen(false)} />}
      {walletOpen && <GoldWallet onClose={() => setWalletOpen(false)} />}
      <SettingsScreen />
      <LegalViewer />
      {/* Chip del modo "actuar como usuario de promoción": siempre visible
          para que el dueño sepa en todo momento en quién está publicado */}
      {store.actAs && s.onboarded && (
        <button onClick={() => store.setActAs(null)}
          className="fixed top-[max(env(safe-area-inset-top),10px)] left-1/2 -translate-x-1/2 z-[130] max-w-[92vw] flex items-center gap-2 bg-black/85 text-white text-[11px] font-bold pl-3 pr-2.5 py-2 rounded-full border border-amber-400/50 shadow-2xl active:scale-95 transition">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
          <span className="truncate">Actúas como {store.actAs.name}</span>
          <span className="text-amber-300 shrink-0">· Volver a ti</span>
        </button>
      )}
      <Toasts />
      <InstallBanner />
      <Splash />
      {/* Agente autorreparador: vigilante + banner de reconexión */}
      <Watchdog onStatus={onStatus} />
      <ConnectionBanner offline={offline} />
      {!s.onboarded && !fbConfigured && <SetupNeeded />}
      {!s.onboarded && fbConfigured && <Onboarding />}
      {s.onboarded && <Tour />}
    </div>
  );
}

// ============ Cuenta suspendida ============
// El administrador bloqueó esta cuenta: se cierra la sesión y no
// puede seguir usando la app hasta que lo desbloquee.
function BannedOverlay() {
  const out = async () => {
    try { await signOutCloud(); } catch { /* */ }
    window.location.reload();
  };
  return (
    <div className="fixed inset-0 z-[190] bg-[#0b0b16] grid place-items-center px-8 text-center">
      <div>
        <div className="w-16 h-16 rounded-3xl bg-rose-500/20 text-rose-400 grid place-items-center mx-auto"><Icon name="shield" size={30} /></div>
        <p className="text-xl font-extrabold text-white mt-5">Cuenta suspendida</p>
        <p className="text-sm text-white/50 mt-2 max-w-xs">
          El administrador de Hey U! bloqueó esta cuenta por romper las normas de la comunidad.
          Si crees que fue un error, contacta al soporte de la app.
        </p>
        <button onClick={out} className="mt-6 text-sm font-bold px-6 py-3 rounded-full bg-white/10 text-white hover:bg-white/15 transition">Cerrar sesión</button>
      </div>
    </div>
  );
}

// ============ Falta configurar la nube ============
function SetupNeeded() {
  return (
    <div className="fixed inset-0 z-[100] bg-[#0b0b16] flex flex-col items-center justify-center px-8 text-center">
      <HeyULogo size={72} className="floaty" />
      <h1 className="text-2xl font-extrabold mt-6">Hey U<span style={{ color: "var(--accent)" }}>!</span></h1>
      <p className="text-dim mt-3 max-w-sm text-sm leading-relaxed">
        La app aún no está conectada a la nube. Si administras Hey U!, abre el archivo
        <code className="mx-1 bg-white/10 rounded px-1.5 py-0.5">components/firebase-config.ts</code>
        y pega ahí tus claves de Firebase. Los pasos completos están en la guía de configuración.
      </p>
      <p className="text-[11px] text-dim mt-4">Cuentas reales · Firebase Auth + Firestore</p>
    </div>
  );
}

// ============ Splash de entrada ============
// Se muestra con el logo oficial al abrir la app y se desvanece solo.
// Incluye la firma de la empresa dueña: Gold Life Int. by Alberto Campos.
function Splash() {
  const [gone, setGone] = useState(false);
  const [out, setOut] = useState(false);
  useEffect(() => {
    const t1 = window.setTimeout(() => setOut(true), 1500);
    const t2 = window.setTimeout(() => setGone(true), 2050);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, []);
  if (gone) return null;
  return (
    <div className={`fixed inset-0 z-[200] grid place-items-center bg-[#0b0b16] ${out ? "splash-out" : ""}`} aria-hidden="true">
      <div className="flex flex-col items-center gap-5">
        <div className="logo-in">
          <img src="/icons/logo-full.png" alt="Hey U!" width={112} height={112} style={{ width: 112, height: 112 }} draggable={false} />
        </div>
        <div className="text-center">
          <p className="text-3xl font-extrabold text-white tracking-tight">Hey U<span style={{ color: "#f97316" }}>!</span></p>
          <p className="text-[11px] text-white/40 mt-1">La red social que lo tiene todo</p>
        </div>
        <div className="w-28 h-1 rounded-full bg-white/10 overflow-hidden">
          <div className="splash-bar h-full w-1/3 rounded-full" style={{ background: "linear-gradient(90deg, #f97316, #fbbf24)" }} />
        </div>
      </div>
      {/* Firma de la empresa al abrir, siempre visible en el splash */}
      <div className="absolute bottom-10 left-0 right-0 px-6 text-center">
        <p className="text-sm font-bold text-white/80 tracking-wide">Gold Life Int.</p>
        <p className="text-[10px] text-white/40 mt-0.5">by Alberto Campos</p>
      </div>
    </div>
  );
}

// ============ Toasts ============
function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="fixed bottom-24 left-0 right-0 z-[160] flex flex-col items-center gap-2 pointer-events-none px-6">
      {toasts.map((t) => (
        <div key={t.id} className="fadeup bg-surface border border-line shadow-2xl rounded-2xl px-4 py-2.5 text-sm font-medium max-w-sm text-center">
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ============ Banner de instalación PWA ============
function InstallBanner() {
  const { s, deferredInstall, askInstall } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const isStandalone = typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)").matches;
  if (!deferredInstall || isStandalone || dismissed || !s.onboarded) return null;
  return (
    <div className="fixed top-[max(env(safe-area-inset-top),10px)] left-3 right-3 z-[55] fadeup">
      <div className="glass border border-line rounded-3xl p-3 flex items-center gap-3 shadow-2xl">
        <HeyULogo size={38} />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm">Instala Hey U!</p>
          <p className="text-[11px] text-dim">Úsalo como app en tu celular, tablet o PC</p>
        </div>
        <button onClick={askInstall} className="grad text-white text-xs font-bold px-3.5 py-2 rounded-full shrink-0">Instalar</button>
        <button onClick={() => setDismissed(true)} className="p-1.5 text-dim shrink-0" aria-label="Cerrar banner"><Icon name="x" size={16} /></button>
      </div>
    </div>
  );
}

// ============ Onboarding ============
// El flujo de registro (número, SMS, 18+, términos y permisos) vive en onboarding.tsx
