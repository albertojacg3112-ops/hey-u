// Centro de Ajustes de Hey U!: cuenta, privacidad, listas, apariencia, eventos,
// notificaciones, almacenamiento, dispositivos, parental, permisos, marketplace y legal.
"use client";
import React, { useEffect, useMemo, useState } from "react";
import { MImg } from "./media-view";
import { useStore } from "./store";
import { Avatar, EmptyState, IconButton, Modal, Toggle, useEscape } from "./ui";
import { Icon, HeyULogo } from "./icons";
import { ACCENTS, TONES } from "./data";
import { APP_ICONS, BUBBLES, THEMES, TEXT_COLORS, WALLPAPERS, iconFileFor, playTone } from "./theme";
import { openLegal } from "./legal";
import { InviteModal } from "./invite";
import { GuideScreen } from "./guide";
import { phoneReady, subscribeOrdersForSeller, subscribeOrdersForBuyer, isEmailAdmin, sendMyVerificationEmail, myEmailVerified } from "./cloud";
import { sellerLevelFor, SELLER_LEVELS, ORDER_STATUS_TEXT, money } from "./commerce";
import { StickerStudio } from "./sticker-studio";
import type { Contact, Order } from "./types";

type Screen =
  | "hub" | "cuenta" | "privacidad" | "listas" | "apariencia" | "eventos"
  | "notif" | "storage" | "parental" | "permisos"
  | "ayuda" | "numero" | "destacados" | "bloqueados" | "info-cuenta" | "ventas" | "pedidos"
  | "stickers";

export function SettingsScreen() {
  const { settingsOpen, setSettingsOpen } = useStore();
  const [screen, setScreen] = useState<Screen>("hub");
  useEscape(() => (screen === "hub" ? setSettingsOpen(false) : setScreen("hub")), settingsOpen);
  if (!settingsOpen) return null;

  const back = () => setScreen("hub");
  return (
    <div className="fixed inset-0 z-[105] bg-[var(--bg)] flex flex-col">
      <div className="flex-1 relative overflow-hidden">
        <div className={screen === "hub" ? "absolute inset-0 flex flex-col" : "hidden"}>
          <Hub onOpen={setScreen} onClose={() => setSettingsOpen(false)} />
        </div>
        {screen !== "hub" && (
          <div className="absolute inset-0 flex flex-col">
            <SubHeader title={TITLE[screen]} onBack={back} />
            <div className="flex-1 overflow-y-auto px-4 pb-24">
              {screen === "cuenta" && <Cuenta onOpen={setScreen} />}
              {screen === "ventas" && <Ventas onOpen={setScreen} />}
              {screen === "pedidos" && <MisPedidos />}
              {screen === "numero" && <CambiarNumero />}
              {screen === "info-cuenta" && <InfoCuenta />}
              {screen === "privacidad" && <Privacidad onOpen={setScreen} />}
              {screen === "bloqueados" && <Bloqueados />}
              {screen === "listas" && <Listas />}
              {screen === "apariencia" && <Apariencia />}
              {screen === "eventos" && <Eventos />}
              {screen === "notif" && <Notif />}
              {screen === "storage" && <Storage />}
              {screen === "parental" && <Parental />}
              {screen === "permisos" && <Permisos />}
              {screen === "ayuda" && <Ayuda />}
              {screen === "destacados" && <Destacados />}
              {screen === "stickers" && <StickerStudio open onClose={() => setScreen("hub")} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const TITLE: Record<Exclude<Screen, "hub">, string> = {
  cuenta: "Cuenta y seguridad", numero: "Cambiar número", "info-cuenta": "Información de la cuenta",
  privacidad: "Privacidad", bloqueados: "Contactos bloqueados", listas: "Listas",
  apariencia: "Apariencia", eventos: "Eventos", notif: "Notificaciones",
  storage: "Almacenamiento y datos",
  parental: "Controles parentales", permisos: "Permisos",
  ayuda: "Ayuda y soporte", destacados: "Mensajes destacados",
  ventas: "Ventas y comisiones", pedidos: "Mis pedidos",
  stickers: "Mis stickers",
};

function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="glass border-b border-line flex items-center gap-1 px-2 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
      <IconButton name="left" onClick={onBack} label="Atrás" />
      <h2 className="font-bold text-base truncate">{title}</h2>
    </div>
  );
}

// ============ Piezas de UI reutilizables ============
function SGroup({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <>
      {label && <p className="text-xs font-bold text-dim uppercase tracking-wide mt-5 mb-2 px-1">{label}</p>}
      <div className="bg-surface border border-line rounded-3xl divide-y divide-line overflow-hidden">{children}</div>
    </>
  );
}

function SRow({ icon, title, desc, right, onClick, danger, badge }: {
  icon: string; title: string; desc?: string; right?: React.ReactNode; onClick?: () => void; danger?: boolean; badge?: string;
}) {
  const inner = (
    <>
      <span className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${danger ? "text-rose-400 bg-rose-500/10" : "text-dim bg-white/5"}`}>
        <Icon name={icon} size={17} />
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold truncate ${danger ? "text-rose-400" : ""}`}>{title}{badge && <span className="ml-2 text-[10px] font-bold rounded-full px-2 py-0.5 align-middle" style={{ background: "var(--accent)", color: "#fff" }}>{badge}</span>}</p>
        {desc && <p className="text-[11px] text-dim mt-0.5">{desc}</p>}
      </div>
      {right !== undefined ? right : onClick ? <Icon name="right" size={16} className="text-dim shrink-0" /> : null}
    </>
  );
  if (!onClick) return <div className="flex items-center gap-3 p-3.5">{inner}</div>;
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 p-3.5 text-left transition ${danger ? "hover:bg-rose-500/5" : "hover:bg-white/5"}`}>
      {inner}
    </button>
  );
}

function ToggleRow({ icon, title, desc, on, onChange, onToggleExtra }: {
  icon: string; title: string; desc?: string; on: boolean; onChange: (v: boolean) => void; onToggleExtra?: () => void;
}) {
  return (
    <SRow icon={icon} title={title} desc={desc} onClick={() => { onChange(!on); onToggleExtra?.(); }} right={<Toggle on={on} onChange={(v) => { onChange(v); onToggleExtra?.(); }} />} />
  );
}

function Picker({ open, onClose, title, options, value, onPick, swatch }: {
  open: boolean; onClose: () => void; title: string;
  options: { id: string; name: string }[]; value: string; onPick: (id: string) => void;
  swatch?: (id: string) => React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[120] grid place-items-center p-4 bg-black/60" onClick={onClose}>
      <div className="popin w-full rounded-3xl bg-surface border border-line shadow-2xl max-h-[85dvh] flex flex-col" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h3 className="font-bold text-lg">{title}</h3>
          <IconButton name="x" onClick={onClose} label="Cerrar" />
        </div>
        <div className="px-3 pb-5 overflow-y-auto">
          {options.map((o) => (
            <button key={o.id} onClick={() => { onPick(o.id); onClose(); }}
              className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-white/5 text-left">
              {swatch && <span className="shrink-0">{swatch(o.id)}</span>}
              <span className="flex-1 text-sm font-medium">{o.name}</span>
              {value === o.id && <span className="rounded-full grid place-items-center w-6 h-6" style={{ background: "var(--accent)" }}><Icon name="check" size={13} stroke={3} /></span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const PRIV_OPTS = [
  { id: "todos", name: "Todos" },
  { id: "contactos", name: "Mis contactos" },
  { id: "nadie", name: "Nadie" },
];
const TMP_OPTS = [
  { id: "off", name: "Desactivados" },
  { id: "24h", name: "24 horas" },
  { id: "7d", name: "7 días" },
  { id: "90d", name: "90 días" },
];

// ============ Hub principal ============
function Hub({ onOpen, onClose }: { onOpen: (s: Screen) => void; onClose: () => void }) {
  const { s, logout, setSettingsOpen } = useStore();
  const [guideOpen, setGuideOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const upcoming = s.events.length;
  const unreadStars = s.starred.length;
  return (
    <>
      <div className="glass border-b border-line flex items-center gap-1 px-2 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <IconButton name="left" onClick={onClose} label="Cerrar" />
        <h2 className="font-bold text-base">Ajustes</h2>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-24">
        {/* Cabecera de perfil */}
        <div className="flex items-center gap-4 mt-4 mb-1">
          <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={64} />
          <div className="min-w-0">
            <p className="font-bold text-lg truncate">{s.me.name || "Invitado"}</p>
            <p className="text-xs text-dim truncate">{s.email || s.phone || "Cuenta Hey U!"}</p>
            <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> en línea
            </p>
          </div>
        </div>
        <p className="text-sm text-dim px-1 mb-1">{s.me.status}</p>

        {isEmailAdmin(s.email) && (
          <SGroup label="Administración">
            <SRow icon="shield" title="Panel de administrador" desc="Usuarios, Gold Coins, moderación, ShaamView y más" onClick={() => window.dispatchEvent(new Event("heyu-admin"))} />
          </SGroup>
        )}

        <SGroup label="Cuenta">
          <SRow icon="shield" title="Cuenta y seguridad" desc="Tu correo, cerrar sesión, eliminar cuenta" onClick={() => onOpen("cuenta")} />
          <SRow icon="lock" title="Privacidad" desc="Última conexión, bloqueos, mensajes temporales" onClick={() => onOpen("privacidad")} />
          <SRow icon="users" title="Listas" desc="Administrar amigos y grupos" onClick={() => onOpen("listas")} />
        </SGroup>

        <SGroup label="Personaliza tu app">
          <SRow icon="smile" title="Mis stickers y emojis" desc="Crea tus packs y véndelos en la tienda de la app" onClick={() => onOpen("stickers")} />
          <SRow icon="palette" title="Apariencia" desc="Colores, globos de chat, ícono de la app" onClick={() => onOpen("apariencia")} />
          <SRow icon="bell" title="Notificaciones" desc="Tonos de mensajes, grupos y llamadas" onClick={() => onOpen("notif")} />
        </SGroup>

        <SGroup label="App">
          <SRow icon="store" title="Ventas y comisiones" desc="Tu nivel de vendedor, comisión y liquidaciones" onClick={() => onOpen("ventas")} />
          <SRow icon="bag" title="Mis pedidos" desc="Compras hechas en Hey U! Shop" onClick={() => onOpen("pedidos")} />
          <SRow icon="zap" title="Monedero Gold Coins" desc="Tu saldo, nivel de donador y retiros a tu cuenta" onClick={() => window.dispatchEvent(new Event("heyu-wallet"))} />
          <SRow icon="calendar" title="Eventos" desc="Visualizar y administrar" badge={upcoming > 0 ? String(upcoming) : undefined} onClick={() => onOpen("eventos")} />
          <SRow icon="star" title="Destacados" desc="Mensajes guardados" badge={unreadStars > 0 ? String(unreadStars) : undefined} onClick={() => onOpen("destacados")} />
          <SRow icon="database" title="Almacenamiento y datos" desc="Descargas automáticas y caché" onClick={() => onOpen("storage")} />
          <SRow icon="cake" title="Controles parentales" desc="Ajustes para tu familia" onClick={() => onOpen("parental")} />
          <SRow icon="shield" title="Permisos" desc="Cámara, micrófono, contactos y más" onClick={() => onOpen("permisos")} />
        </SGroup>

        <SGroup label="Guía y ayuda">
          <SRow icon="help" title="Guía de la app" desc="Cómo armar tu feed, invitar amigos y usar todo" onClick={() => setGuideOpen(true)} />
          <SRow icon="file" title="Términos y condiciones" onClick={() => openLegal("terminos")} />
          <SRow icon="shield" title="Política de privacidad y datos" onClick={() => openLegal("privacidad")} />
          <SRow icon="store" title="Ventas, pagos y comisiones" onClick={() => openLegal("ventas")} />
          <SRow icon="info" title="Permisos del dispositivo" onClick={() => openLegal("permisos")} />
          <SRow icon="database" title="Política de cookies" onClick={() => openLegal("cookies")} />
          <SRow icon="users" title="Reglas de la comunidad" onClick={() => openLegal("comunidad")} />
          <SRow icon="help" title="Ayuda y soporte" onClick={() => onOpen("ayuda")} />
        </SGroup>

        <SRow icon="logout" title="Cerrar sesión" desc="Tu cuenta queda guardada en la nube" danger onClick={() => setLogoutOpen(true)} />
        <p className="text-center text-[11px] text-dim mt-4">Hey U! v2.0 · Cuentas reales en la nube · 18+</p>
        <p className="text-center text-[10px] text-dim mt-1">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
      </div>

      <GuideScreen open={guideOpen} onClose={() => setGuideOpen(false)} />
      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Cerrar sesión">
        <p className="text-sm text-dim">Tu cuenta y tus chats quedan guardados; podrás entrar de nuevo con tu correo y contraseña.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={() => setLogoutOpen(false)} className="bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold">Cancelar</button>
          <button onClick={() => { setSettingsOpen(false); void logout(); }} className="bg-rose-500 text-white rounded-2xl py-3 text-sm font-bold">Cerrar sesión</button>
        </div>
      </Modal>
    </>
  );
}

// ============ Cuenta y seguridad ============
function VerificacionAdmin() {
  const { s, toast } = useStore();
  const [verified, setVerified] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => { myEmailVerified().then(setVerified).catch(() => setVerified(null)); }, []);
  if (!isEmailAdmin(s.email) || verified === true) return null;
  const send = async () => {
    setSending(true);
    try {
      await sendMyVerificationEmail();
      toast("Correo de verificación enviado. Revisa tu Gmail y confirma.");
    } catch { toast("No se pudo enviar. Intenta de nuevo en unos minutos."); }
    setSending(false);
  };
  return (
    <SGroup label="Administrador">
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-4">
        <p className="text-sm font-bold text-amber-300">Activa tu Panel de administrador</p>
        <p className="text-[12px] text-dim mt-1">
          {verified === false
            ? "Tu correo aún no está verificado. Confirma el correo que Firebase te envió (revisa tu Gmail) y vuelve a entrar."
            : "Envía el correo de verificación a tu Gmail y confírmalo ahí. El panel se activa solo al volver a entrar."}
        </p>
        <button onClick={send} disabled={sending}
          className="grad text-white text-xs font-bold px-4 py-2.5 rounded-full mt-3 disabled:opacity-60">
          {sending ? "Enviando…" : "Enviar correo de verificación"}
        </button>
      </div>
    </SGroup>
  );
}

function Cuenta({ onOpen }: { onOpen: (s: Screen) => void }) {
  const { s, deleteAccount, setSettingsOpen, setMarketingOptIn } = useStore();
  const [delOpen, setDelOpen] = useState(false);
  return (
    <>
      <VerificacionAdmin />
      <SGroup label="Tu cuenta">
        <SRow icon="at" title="Correo de la cuenta" desc={s.email || "—"} />
        {s.phone && <SRow icon="phone" title="Teléfono" desc={s.phone} />}
        <SRow icon="user" title="Tu ID" desc={`@${s.me.handle.replace("@", "")} · código de invitación: ${s.me.inviteCode ?? "—"}`} />
      </SGroup>
      {phoneReady() && (
        <SGroup label="Teléfono">
          <SRow icon="phone" title="Cambiar número" desc={`Actual: ${s.phone || "—"}`} onClick={() => onOpen("numero")} />
        </SGroup>
      )}
      <SGroup label="Consentimientos">
        <div className="flex items-center gap-3 p-3.5">
          <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name="zap" size={18} /></span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">Ofertas y promociones</p>
            <p className="text-[11px] text-dim">Novedades y campañas de Hey U! (opcional)</p>
          </div>
          <Toggle on={s.marketingOptIn} onChange={(v) => setMarketingOptIn(v)} />
        </div>
        <SRow icon="file" title="Ver consentimientos registrados" desc="Términos, privacidad y permisos aceptados" onClick={() => openLegal("permisos")} />
      </SGroup>
      <SGroup label="Sesión">
        <SRow icon="trash" title="Eliminar mi cuenta" desc="Borra tu perfil, tus chats y tus publicaciones" danger onClick={() => setDelOpen(true)} />
      </SGroup>
      <p className="text-[11px] text-dim mt-4 px-1">Cuenta creada el {s.registeredAt ? new Date(s.registeredAt).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "—"} · Protegida por Firebase Auth.</p>

      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Eliminar cuenta">
        <p className="text-sm text-dim">Esto borrará tu perfil, tus chats, tus publicaciones y tu cuenta de la nube. La acción no se puede deshacer.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={() => setDelOpen(false)} className="bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold">Cancelar</button>
          <button onClick={() => { setSettingsOpen(false); void deleteAccount(); }} className="bg-rose-500 text-white rounded-2xl py-3 text-sm font-bold">Eliminar todo</button>
        </div>
      </Modal>
    </>
  );
}

function CambiarNumero() {
  const { toast } = useStore();
  const [num, setNum] = useState("");
  const digits = num.replace(/\D/g, "");
  const fmt = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 10);
    return d.length <= 3 ? d : d.length <= 6 ? `${d.slice(0, 3)} ${d.slice(3)}` : `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  };
  return (
    <>
      <p className="text-sm text-dim mt-3 px-1">La conexión de un número de teléfono a tu cuenta se hace durante el registro con SMS real. Cambiarlo después estará disponible cuando el administrador active el SMS de pago (Blaze).</p>
      <SGroup label="Número que conectarías">
        <div className="flex items-center gap-2 p-3.5">
          <span className="bg-surface2 border border-line rounded-xl px-3 py-2.5 text-sm font-semibold flex items-center gap-1.5 shrink-0">🇲🇽 +52</span>
          <input value={fmt(num)} onChange={(e) => setNum(e.target.value)} inputMode="numeric" placeholder="10 dígitos"
            className="flex-1 bg-surface2 border border-line rounded-xl px-3 py-2.5 outline-none text-sm" />
        </div>
      </SGroup>
      <button disabled onClick={() => toast("Disponible al activar SMS en el plan Blaze")}
        className="grad w-full text-white font-semibold rounded-2xl py-3 mt-5 disabled:opacity-40">Conectar número (próximamente)</button>
    </>
  );
}

function InfoCuenta() {
  const { s, authUid } = useStore();
  const stats = [
    ["Correo", s.email || "—"], ["Nombre", s.me.name || "—"], ["Usuario", "@" + s.me.handle.replace("@", "")],
    ["Código de invitación", s.me.inviteCode ?? "—"],
    ["Amigos conectados", String(s.contacts.filter((c) => c.onHeyU).length)], ["Chats", String(s.chats.length)],
    ["Grupos", String(s.chats.filter((c) => c.type === "group").length)], ["Publicaciones", String(s.posts.filter((p) => p.userId === authUid).length)],
    ["Destacados", String(s.starred.length)],
  ];
  return (
    <>
      <p className="text-sm text-dim mt-3 px-1">Resumen de tu cuenta en Hey U!.</p>
      <SGroup label="Datos de la cuenta">
        {stats.map(([k, v]) => <SRow key={k} icon="info" title={k} desc={v} />)}
      </SGroup>
    </>
  );
}

// ============ Privacidad ============
function Privacidad({ onOpen }: { onOpen: (s: Screen) => void }) {
  const { s, setPref, toast, authUid } = useStore();
  const [pick, setPick] = useState<null | { key: keyof typeof s.prefs; title: string; opts: { id: string; name: string }[] }>(null);
  const [tmpPick, setTmpPick] = useState(false);
  const blocked = s.blocked.length;
  return (
    <>
      <div className="grad rounded-3xl p-4 mt-4 text-white">
        <p className="font-bold text-sm flex items-center gap-2"><Icon name="shield" size={16} /> Comprobación rápida de privacidad</p>
        <div className="grid grid-cols-2 gap-2 mt-3 text-[12px] font-semibold">
          <Check label="Visto azul" ok={s.prefs.readReceipts} />
          <Check label="Bloqueos" ok={blocked > 0} />
          <Check label="Mensajes temporales" ok={s.prefs.temporaryMsgs !== "off"} />
          <Check label="Ubicación oculta" ok={s.prefs.ghostMode} />
        </div>
      </div>

      <SGroup label="Visibilidad">
        <SRow icon="eye" title="Última conexión y en línea" desc={privName(s.prefs.lastSeen)} onClick={() => setPick({ key: "lastSeen", title: "¿Quién ve tu última conexión?", opts: PRIV_OPTS })} />
        <SRow icon="camera" title="Foto de perfil" desc={privName(s.prefs.photoPrivacy)} onClick={() => setPick({ key: "photoPrivacy", title: "¿Quién ve tu foto de perfil?", opts: PRIV_OPTS })} />
        <SRow icon="status" title="Estados" desc={privName(s.prefs.statusPrivacy)} onClick={() => setPick({ key: "statusPrivacy", title: "¿Quién ve tus estados?", opts: PRIV_OPTS })} />
        <SRow icon="users" title="Agregar a grupos" desc={privName(s.prefs.whoAddsGroups)} onClick={() => setPick({ key: "whoAddsGroups", title: "¿Quién puede agregarte a grupos?", opts: PRIV_OPTS })} />
        <ToggleRow icon="checkCheck" title="Confirmaciones de lectura" desc="Si se desactivan, no verás las de otros" on={s.prefs.readReceipts} onChange={(v) => setPref({ readReceipts: v })} />
        <ToggleRow icon="pinOff" title="Modo fantasma" desc="Oculta tu ubicación y no apareces en Flint (privacidad total)" on={s.prefs.ghostMode} onChange={(v) => { setPref({ ghostMode: v }); if (v && authUid) { void import("./cloud").then(({ setDiscoverOn }) => setDiscoverOn(authUid, false)).catch(() => {}); } }} />
      </SGroup>

      <SGroup label="Mensajes y llamadas">
        <SRow icon="clock" title="Mensajes temporales por defecto" desc={TMP_OPTS.find((o) => o.id === s.prefs.temporaryMsgs)?.name} onClick={() => setTmpPick(true)} />
        <ToggleRow icon="phoneOff" title="Silenciar llamadas de desconocidos" desc="Solo suenan llamadas de tus contactos" on={s.prefs.silenceUnknownCalls} onChange={(v) => setPref({ silenceUnknownCalls: v })} />
        <ToggleRow icon="lock" title="Restringir chats" desc="Bloquea fotos y videos sin calificar en chats" on={s.prefs.restrictChats} onChange={(v) => setPref({ restrictChats: v })} />
        <ToggleRow icon="camera" title="Permitir efectos de cámara" desc="Filtros y stickers en fotos y videollamadas" on={s.prefs.cameraEffects} onChange={(v) => setPref({ cameraEffects: v })} />
      </SGroup>

      <SGroup label="Bloqueos">
        <SRow icon="ban" title="Contactos bloqueados" desc={blocked > 0 ? `${blocked} bloqueado(s)` : "Nadie bloqueado"} onClick={() => onOpen("bloqueados")} />
        <SRow icon="users" title="Grupos bloqueados" desc="Los grupos que no pueden escribirte" onClick={() => toast("Bloquea grupos desde su perfil en el chat")} />
        <SRow icon="phoneOff" title="Llamadas silenciadas" desc="Contactos cuyas llamadas no suenan" onClick={() => toast("Silencia a alguien desde Listas o su perfil")} />
      </SGroup>

      <Picker open={!!pick} onClose={() => setPick(null)} title={pick?.title ?? ""}
        options={pick?.opts ?? []} value={pick ? String(s.prefs[pick.key]) : ""}
        onPick={(id) => setPref({ [pick!.key]: id } as any)} />
      <Picker open={tmpPick} onClose={() => setTmpPick(false)} title="Mensajes temporales" options={TMP_OPTS} value={s.prefs.temporaryMsgs} onPick={(id) => setPref({ temporaryMsgs: id as any })} />
    </>
  );
}

function Check({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 ${ok ? "bg-white/15" : "bg-white/5 text-white/70"}`}>
      <Icon name={ok ? "check" : "x"} size={12} stroke={3} /> {label}
    </span>
  );
}

const privName = (v: string) => PRIV_OPTS.find((o) => o.id === v)?.name ?? v;

function Bloqueados() {
  const { s, unblockContact, contactById } = useStore();
  const list = s.blocked.map((id) => contactById(id)).filter(Boolean) as Contact[];
  if (list.length === 0) return <p className="text-sm text-dim mt-4 px-1">No tienes contactos bloqueados. Bloquea a alguien desde su perfil o desde Listas.</p>;
  return (
    <SGroup label={`Bloqueados (${list.length})`}>
      {list.map((c) => (
        <SRow key={c.id} icon="ban" title={c.name} desc={c.phone} danger
          right={<button onClick={() => unblockContact(c.id)} className="text-xs font-semibold rounded-full px-3 py-1.5 bg-white/10">Desbloquear</button>} />
      ))}
    </SGroup>
  );
}

// ============ Listas (personas y grupos) ============
function Listas() {
  const { s, blockContact, unblockContact, setPref, openChat, openChatId, chatOfContact, setSettingsOpen } = useStore();
  const people = s.contacts;
  const groups = s.chats.filter((c) => c.type === "group");
  const isFriend = (id: string) => s.prefs.closeFriends.includes(id);
  const [tab, setTab] = useState<"personas" | "grupos">("personas");
  const [inviteOpen, setInviteOpen] = useState(false);
  return (
    <>
      <div className="flex gap-2 mt-4">
        <button onClick={() => setTab("personas")} className={`flex-1 rounded-2xl py-2.5 text-sm font-semibold border ${tab === "personas" ? "border-transparent" : "border-line text-dim"}`} style={tab === "personas" ? { background: "var(--accent)", color: "#fff" } : undefined}>Personas ({people.length})</button>
        <button onClick={() => setTab("grupos")} className={`flex-1 rounded-2xl py-2.5 text-sm font-semibold border ${tab === "grupos" ? "border-transparent" : "border-line text-dim"}`} style={tab === "grupos" ? { background: "var(--accent)", color: "#fff" } : undefined}>Grupos ({groups.length})</button>
      </div>

      {tab === "personas" && (
        <SGroup label="Administrar personas">
          {people.map((c) => {
            const blocked = s.blocked.includes(c.id);
            return (
              <SRow key={c.id} icon="user" title={c.name} desc={c.onHeyU ? `${c.handle} · en Hey U!` : `${c.phone ?? ""} · sin la app`}
                right={
                  <span className="flex items-center gap-1.5 shrink-0">
                    <button title="Mejores amigos" onClick={() => setPref({ closeFriends: isFriend(c.id) ? s.prefs.closeFriends.filter((x) => x !== c.id) : [...s.prefs.closeFriends, c.id] })}
                      className="w-8 h-8 rounded-full grid place-items-center bg-white/5" style={isFriend(c.id) ? { color: "#facc15" } : { color: "var(--dim)" }}>
                      <Icon name="star" size={14} fill={isFriend(c.id)} />
                    </button>
                    <button onClick={() => blocked ? unblockContact(c.id) : blockContact(c.id)} className="text-[11px] font-semibold rounded-full px-2.5 py-1 bg-rose-500/10 text-rose-400 border border-rose-500/30">
                      {blocked ? "Desbloq." : "Bloq."}
                    </button>
                    {c.onHeyU && (
                      <button onClick={() => { const ch = chatOfContact(c.id); openChat(ch.id); setSettingsOpen(false); }} className="w-8 h-8 rounded-full grid place-items-center bg-white/5 text-dim"><Icon name="chat" size={14} /></button>
                    )}
                  </span>
                } />
            );
          })}
          <SRow icon="share" title="Invitar amigos" desc="Elige contactos de tu agenda y mándales el enlace por SMS o mensajería"
            onClick={() => setInviteOpen(true)} />
        </SGroup>
      )}

      {tab === "grupos" && (
        <SGroup label="Administrar grupos">
          {groups.map((g) => (
            <SRow key={g.id} icon="users" title={g.name ?? "Grupo"} desc={`${g.members.length + 1} participantes · ${g.messages.length} mensajes`} onClick={() => { openChat(g.id); setSettingsOpen(false); }} />
          ))}
          {groups.length === 0 && <div className="p-4 text-sm text-dim">No participas en ningún grupo.</div>}
        </SGroup>
      )}
      <p className="text-[11px] text-dim mt-3 px-1">Consejo: las estrellas marcan a tus mejores amigos (lista de amigos cercanos para estados).</p>
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </>
  );
}

// ============ Apariencia ============
function Apariencia() {
  const { s, setPref, setAccent, toast } = useStore();
  const [pick, setPick] = useState<null | { kind: "theme" | "bubble" | "text" | "wall" | "style" }>(null);
  const isLight = THEMES.find((t) => t.id === s.prefs.theme)?.dark === false;
  return (
    <>
      <SGroup label="Combinación de colores de la app">
        {THEMES.filter((t) => t.id !== "violeta-noche").map((t) => (
          <button key={t.id} onClick={() => { setPref({ theme: t.id }); setAccent(t.vars.accent); }}
            className={`w-full flex items-center gap-3 p-3.5 text-left transition ${s.prefs.theme === t.id ? "bg-white/5" : "hover:bg-white/5"}`}>
            <span className="w-10 h-10 rounded-2xl border border-line shrink-0 grid place-items-center" style={{ background: t.vars.bg }}>
              <span className="w-5 h-5 rounded-full" style={{ background: `linear-gradient(135deg, ${t.vars.accent}, ${t.vars.accent2})` }} />
            </span>
            <span className="flex-1 text-sm font-semibold">{t.name}{t.dark ? "" : " · claro"}</span>
            {s.prefs.theme === t.id && <span className="rounded-full grid place-items-center w-6 h-6" style={{ background: "var(--accent)" }}><Icon name="check" size={13} stroke={3} /></span>}
          </button>
        ))}
        <button onClick={() => { setPref({ theme: "violeta-noche" }); setAccent("#8b5cf6"); }}
          className={`w-full flex items-center gap-3 p-3.5 text-left transition ${s.prefs.theme === "violeta-noche" ? "bg-white/5" : "hover:bg-white/5"}`}>
          <span className="w-10 h-10 rounded-2xl border border-line shrink-0 grid place-items-center" style={{ background: "#0b0b16" }}>
            <span className="w-5 h-5 rounded-full" style={{ background: "linear-gradient(135deg,#8b5cf6,#ec4899)" }} />
          </span>
          <span className="flex-1 text-sm font-semibold">Violeta Noche · clásico Hey U!</span>
          {s.prefs.theme === "violeta-noche" && <span className="rounded-full grid place-items-center w-6 h-6" style={{ background: "var(--accent)" }}><Icon name="check" size={13} stroke={3} /></span>}
        </button>
      </SGroup>

      <SGroup label="Estilo del chat">
        <SRow icon="chat" title="Estilo de los globos" desc={{ moderno: "Moderno (redondeado)", clasico: "Clásico (esquinas rectas)", compacto: "Compacto (más densidad)" }[s.prefs.chatStyle]} onClick={() => setPick({ kind: "style" })} />
        <SRow icon="image" title="Fondo del chat" desc={WALLPAPERS.find((w) => w.id === s.prefs.wallpaper)?.name} onClick={() => setPick({ kind: "wall" })} />
        <SRow icon="palette" title="Color de los globos de chat" desc={BUBBLES.find((b) => b.id === s.prefs.bubble)?.name} onClick={() => setPick({ kind: "bubble" })} />
        <SRow icon="edit" title="Color del texto en tus mensajes" desc={TEXT_COLORS.find((c) => c.id === s.prefs.textColor)?.name} onClick={() => setPick({ kind: "text" })} />
      </SGroup>

      <SGroup label="Ícono de la app">
        <div className="p-3.5">
          <p className="text-[11px] text-dim mb-3">Elige el ícono del launcher. Se aplica al navegador y se actualiza por completo al reinstalar la app.</p>
          <div className="flex gap-3 flex-wrap">
            {APP_ICONS.map((a) => (
              <button key={a.id} onClick={() => { setPref({ appIcon: a.id }); toast(`Ícono ${a.name} aplicado`); }}
                className="flex flex-col items-center gap-1.5">
                <img src={iconFileFor(a.id)} alt={a.name} width={52} height={52}
                  className={`rounded-2xl ${s.prefs.appIcon === a.id ? "ring-2 ring-offset-2 ring-offset-transparent" : "opacity-80"}`}
                  style={s.prefs.appIcon === a.id ? { boxShadow: "0 0 0 2px var(--accent)" } : undefined} />
                <span className="text-[10px] text-dim">{a.name}</span>
              </button>
            ))}
          </div>
        </div>
      </SGroup>

      <SGroup label="Acento personalizado (Tu Vibe)">
        <div className="flex gap-2.5 p-3.5 flex-wrap">
          {ACCENTS.map((a) => (
            <button key={a.value} onClick={() => setAccent(a.value)}
              className={`w-9 h-9 rounded-full border-2 transition ${s.accent === a.value ? "border-white scale-110" : "border-transparent"}`}
              style={{ background: a.value }} aria-label={a.name} />
          ))}
        </div>
      </SGroup>
      <p className="text-[11px] text-dim mt-3 px-1">Tema actual: {THEMES.find((t) => t.id === s.prefs.theme)?.name} · modo {isLight ? "claro" : "oscuro"}</p>

      <Picker open={pick?.kind === "style"} onClose={() => setPick(null)} title="Estilo del chat"
        options={[{ id: "moderno", name: "Moderno" }, { id: "clasico", name: "Clásico" }, { id: "compacto", name: "Compacto" }]}
        value={s.prefs.chatStyle} onPick={(id) => setPref({ chatStyle: id as any })} />
      <Picker open={pick?.kind === "wall"} onClose={() => setPick(null)} title="Fondo del chat"
        options={WALLPAPERS.map((w) => ({ id: w.id, name: w.name }))} value={s.prefs.wallpaper} onPick={(id) => setPref({ wallpaper: id as any })} />
      <Picker open={pick?.kind === "bubble"} onClose={() => setPick(null)} title="Color de globos de chat"
        options={BUBBLES} value={s.prefs.bubble} onPick={(id) => setPref({ bubble: id })}
        swatch={(id) => <span className="w-7 h-7 rounded-full border border-white/20" style={{ background: BUBBLES.find((b) => b.id === id)?.color || "linear-gradient(135deg,var(--accent),var(--accent2))" }} />} />
      <Picker open={pick?.kind === "text"} onClose={() => setPick(null)} title="Color del texto"
        options={TEXT_COLORS} value={s.prefs.textColor} onPick={(id) => setPref({ textColor: id })}
        swatch={(id) => <span className="text-sm font-bold" style={{ color: TEXT_COLORS.find((c) => c.id === id)?.color }}>Aa</span>} />
    </>
  );
}

// ============ Eventos ============
function Eventos() {
  const { s, addEvent, deleteEvent, toggleGoing, contactById, toast } = useStore();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("21:00");
  const [place, setPlace] = useState("");
  const [invited, setInvited] = useState<string[]>([]);
  const people = s.contacts.filter((c) => c.onHeyU);
  const create = () => {
    if (!title.trim()) return;
    addEvent({ title: title.trim(), date, time, place: place.trim() || "Por definir", invited });
    setCreating(false); setTitle(""); setPlace(""); setInvited([]);
  };
  const fmtDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
  return (
    <>
      <button onClick={() => setCreating(true)} className="grad w-full text-white font-semibold rounded-2xl py-3 mt-4 flex items-center justify-center gap-2">
        <Icon name="plus" size={17} /> Crear evento
      </button>
      {s.events.length === 0 && <p className="text-sm text-dim mt-6 text-center">No hay eventos todavía. Crea uno e invita a tus contactos.</p>}
      {s.events.map((ev) => (
        <div key={ev.id} className="bg-surface border border-line rounded-3xl p-4 mt-3">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-2xl grad grid place-items-center text-white shrink-0"><Icon name="calendar" size={20} /></span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm">{ev.title}</p>
              <p className="text-xs text-dim mt-0.5">{fmtDate(ev.date)} · {ev.time} · {ev.place}</p>
              <div className="flex gap-1 mt-2 flex-wrap">
                {ev.invited.map((id) => (
                  <span key={id} className="text-[10px] font-semibold bg-white/5 border border-line rounded-full px-2 py-0.5 flex items-center gap-1">
                    {contactById(id)?.name.split(" ")[0] ?? id}
                    {ev.going.includes(id) && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                  </span>
                ))}
              </div>
            </div>
            <IconButton name="trash" onClick={() => deleteEvent(ev.id)} label="Eliminar" />
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button onClick={() => toggleGoing(ev.id)}
              className={`flex-1 rounded-2xl py-2 text-xs font-bold border transition ${ev.going.includes("me") ? "border-transparent text-white" : "border-line text-dim"}`}
              style={ev.going.includes("me") ? { background: "var(--accent)" } : undefined}>
              {ev.going.includes("me") ? "Voy a asistir ✓" : "¿Vas a ir? Confirmar"}
            </button>
            <button onClick={() => toast("Invitaciones enviadas por Hey U!")}
              className="rounded-2xl px-4 py-2 text-xs font-bold bg-white/5 border border-line text-dim">Reenviar invitación</button>
          </div>
        </div>
      ))}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nuevo evento">
        <div className="space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nombre del evento"
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-dim">Fecha
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-surface2 border border-line rounded-2xl px-3 py-2.5 outline-none text-sm mt-1" />
            </label>
            <label className="text-xs text-dim">Hora
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full bg-surface2 border border-line rounded-2xl px-3 py-2.5 outline-none text-sm mt-1" />
            </label>
          </div>
          <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Lugar (dirección)"
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />
          <p className="text-xs font-bold text-dim uppercase tracking-wide pt-1">Invitar contactos</p>
          <div className="max-h-40 overflow-y-auto -mx-2">
            {people.map((c) => (
              <button key={c.id} onClick={() => setInvited((v) => v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id])}
                className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/5 text-left">
                <Avatar name={c.name} grad={c.grad} photo={c.photo} size={36} />
                <span className="flex-1 text-sm font-medium truncate">{c.name}</span>
                <span className={`w-5 h-5 rounded-full border-2 grid place-items-center ${invited.includes(c.id) ? "border-transparent" : "border-white/30"}`} style={invited.includes(c.id) ? { background: "var(--accent)" } : undefined}>
                  {invited.includes(c.id) && <Icon name="check" size={11} stroke={3} />}
                </span>
              </button>
            ))}
          </div>
          <button onClick={create} disabled={!title.trim()} className="grad w-full text-white font-semibold rounded-2xl py-3 disabled:opacity-40">
            Crear evento {invited.length > 0 && `e invitar a ${invited.length}`}
          </button>
        </div>
      </Modal>
    </>
  );
}

// ============ Notificaciones ============
function Notif() {
  const { s, setPref, setPermission, toast } = useStore();
  const [pick, setPick] = useState<null | { key: "toneMessages" | "toneGroups" | "toneCalls"; title: string }>(null);
  const opts = TONES.map((t) => ({ id: t.id, name: t.name }));
  return (
    <>
      <SGroup label="Tonos">
        <SRow icon="chat" title="Tonos de mensajes" desc={TONES.find((t) => t.id === s.prefs.toneMessages)?.name} onClick={() => setPick({ key: "toneMessages", title: "Tono de mensajes" })} />
        <SRow icon="users" title="Tonos de grupos" desc={TONES.find((t) => t.id === s.prefs.toneGroups)?.name} onClick={() => setPick({ key: "toneGroups", title: "Tono de grupos" })} />
        <SRow icon="phone" title="Tonos de llamadas" desc={TONES.find((t) => t.id === s.prefs.toneCalls)?.name} onClick={() => setPick({ key: "toneCalls", title: "Tono de llamadas" })} />
      </SGroup>
      <SGroup label="General">
        <ToggleRow icon="volume" title="Sonidos en la app" desc="Reproduce tonos al llegar mensajes" on={s.prefs.sounds} onChange={(v) => setPref({ sounds: v })} />
        <ToggleRow icon="zap" title="Vibración" desc="Vibrar al recibir notificaciones" on={s.prefs.vibrate} onChange={(v) => setPref({ vibrate: v })} />
      </SGroup>
      {!s.permissions.notifications && (
        <SGroup label="Permiso del sistema">
          <SRow icon="bell" title="Activar notificaciones" desc="Hey U! necesita permiso del navegador"
            right={<button onClick={async () => {
              try {
                if ("Notification" in window) {
                  const r = await Notification.requestPermission();
                  setPermission("notifications", r === "granted");
                  if (r !== "granted") toast("Permiso denegado; actívalo desde el navegador");
                } else setPermission("notifications", true);
              } catch { setPermission("notifications", true); }
            }} className="text-xs font-semibold rounded-full px-3 py-1.5 text-white" style={{ background: "var(--accent)" }}>Permitir</button>} />
        </SGroup>
      )}
      <Picker open={!!pick} onClose={() => setPick(null)} title={pick?.title ?? ""} options={opts}
        value={pick ? s.prefs[pick.key] : ""}
        onPick={(id) => { if (pick) setPref({ [pick.key]: id } as any); playTone(id); }}
        swatch={(id) => (
          <span className="w-8 h-8 rounded-full bg-white/5 grid place-items-center text-dim"><Icon name="volume" size={14} /></span>
        )} />
    </>
  );
}

// ============ Almacenamiento y datos ============
function Storage() {
  const { s, setPref, toast } = useStore();
  const sizes = useMemo(() => s.chats.map((c) => ({
    chat: c,
    mb: Math.max(0.2, c.messages.reduce((acc, m) => acc + (m.media?.length ? m.media.length / 900_000 : 0.05 * c.messages.length), 0)).toFixed(1),
  })).sort((a, b) => Number(b.mb) - Number(a.mb)).slice(0, 5), [s.chats]);
  const totalMb = sizes.reduce((acc, x) => acc + Number(x.mb), 0).toFixed(1);
  return (
    <>
      <SGroup label="Descargas automáticas">
        <ToggleRow icon="image" title="Fotos" on={s.prefs.autoDownloadPhotos} onChange={(v) => setPref({ autoDownloadPhotos: v })} />
        <ToggleRow icon="play" title="Videos" on={s.prefs.autoDownloadVideos} onChange={(v) => setPref({ autoDownloadVideos: v })} />
        <ToggleRow icon="file" title="Documentos" on={s.prefs.autoDownloadDocs} onChange={(v) => setPref({ autoDownloadDocs: v })} />
      </SGroup>
      <SGroup label="Ahorro de datos">
        <ToggleRow icon="zap" title="Ahorro de datos" desc="Reduce la calidad de videos y llamadas" on={s.prefs.dataSaver} onChange={(v) => setPref({ dataSaver: v })} />
      </SGroup>
      <SGroup label="Multimedia">
        <ToggleRow icon="download" title="Guardar en el móvil" desc="Guarda en tu galería lo que envías y recibes" on={s.prefs.saveMedia} onChange={(v) => setPref({ saveMedia: v })} />
      </SGroup>
      <SGroup label={`Almacenamiento del teléfono (${totalMb} MB)`}>
        {sizes.map(({ chat, mb }) => (
          <SRow key={chat.id} icon={chat.type === "group" ? "users" : "chat"}
            title={chat.type === "group" ? chat.name ?? "Grupo" : s.contacts.find((c) => c.id === chat.members[0])?.name ?? "Chat"}
            desc={`${mb} MB · ${chat.messages.length} mensajes`} />
        ))}
        <SRow icon="trash" title="Vaciar caché de videos" desc="Libera espacio sin borrar tus chats" danger onClick={() => toast("Caché vaciada: 38 MB liberados")} />
      </SGroup>
    </>
  );
}

// ============ Controles parentales ============
function Parental() {
  const { s, setParental, toast } = useStore();
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const p = s.parental;
  const savePin = () => {
    if (pin.length !== 4) return;
    setParental({ pin, enabled: true });
    setPinOpen(false); setPin("");
    toast("Controles parentales activados");
  };
  return (
    <>
      <p className="text-sm text-dim mt-3 px-1">Protege los perfiles de tu familia: filtro de contenido, límites de tiempo y llamadas de desconocidos.</p>
      <SGroup label="Estado">
        <SRow icon="cake" title="Controles parentales" desc={p.enabled ? `Activos · PIN configurado` : "Desactivados"}
          right={<Toggle on={p.enabled} onChange={(v) => { if (v && !p.pin) setPinOpen(true); else setParental({ enabled: v }); }} />} />
      </SGroup>
      {p.enabled && (
        <>
          <SGroup label="Protecciones">
            <ToggleRow icon="eye" title="Filtro de contenido" desc="Oculta contenido sensible en Blynk y Zyless" on={p.contentFilter} onChange={(v) => setParental({ contentFilter: v })} />
            <ToggleRow icon="lock" title="Modo restringido" desc="Solo chats aprobados por el adulto responsable" on={p.restrictedMode} onChange={(v) => setParental({ restrictedMode: v })} />
            <ToggleRow icon="phoneOff" title="Bloquear números desconocidos" desc="No se aceptan llamadas ni mensajes de fuera de contactos" on={p.blockUnknown} onChange={(v) => setParental({ blockUnknown: v })} />
            <SRow icon="clock" title="Límite de tiempo de pantalla" desc={p.screenLimitMin === 0 ? "Sin límite" : `${p.screenLimitMin} minutos al día`}
              onClick={() => {
                const opts = [0, 30, 60, 120, 180];
                const idx = opts.indexOf(p.screenLimitMin);
                setParental({ screenLimitMin: opts[(idx + 1) % opts.length] });
              }} />
          </SGroup>
          <SRow icon="key" title="Cambiar PIN parental" onClick={() => setPinOpen(true)} />
        </>
      )}
      <Modal open={pinOpen} onClose={() => setPinOpen(false)} title="PIN parental">
        <p className="text-sm text-dim">Elige un PIN de 4 dígitos. Lo necesitarás para cambiar estos ajustes.</p>
        <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="····"
          className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-center text-2xl font-bold tracking-widest mt-3" />
        <button onClick={savePin} disabled={pin.length !== 4} className="grad w-full text-white font-semibold rounded-2xl py-3 mt-3 disabled:opacity-40">Guardar PIN</button>
      </Modal>
    </>
  );
}

// ============ Permisos ============
function Permisos() {
  const { s, setPermission, toast } = useStore();
  const P = s.permissions;
  const ask = async (k: keyof typeof P) => {
    try {
      if (k === "notifications" && "Notification" in window) {
        const r = await Notification.requestPermission();
        setPermission(k, r === "granted");
        if (r !== "granted") toast("Permiso denegado; actívalo desde el navegador");
        return;
      }
      if (k === "camera" || k === "microphone") {
        const stream = await navigator.mediaDevices.getUserMedia({ [k === "camera" ? "video" : "audio"]: true });
        stream.getTracks().forEach((t) => t.stop());
        setPermission(k, true);
        return;
      }
      if (k === "location" && "geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          () => setPermission(k, true),
          () => { setPermission(k, false); toast("Permiso de ubicación denegado"); },
          { timeout: 6000 },
        );
        return;
      }
      // contacts / photos: simulado en la demo
      setPermission(k, true);
    } catch {
      setPermission(k, false);
      toast("No se pudo obtener el permiso");
    }
  };
  const rows: { k: keyof typeof P; icon: string; name: string; desc: string }[] = [
    { k: "notifications", icon: "bell", name: "Notificaciones", desc: "Mensajes, grupos, llamadas y eventos" },
    { k: "contacts", icon: "users", name: "Contactos", desc: "Sincroniza tu agenda para chatear e invitar" },
    { k: "camera", icon: "camera", name: "Cámara", desc: "Fotos, estados, efectos y videollamadas" },
    { k: "microphone", icon: "mic", name: "Micrófono", desc: "Notas de voz y llamadas" },
    { k: "photos", icon: "image", name: "Fotos y almacenamiento", desc: "Enviar y guardar multimedia en el móvil" },
    { k: "location", icon: "pin", name: "Ubicación (opcional)", desc: "Flint y ubicación en vivo" },
  ];
  return (
    <>
      <p className="text-sm text-dim mt-3 px-1">Estado de los permisos del sistema. Puedes concederlos o revocarlos aquí y en la configuración de tu teléfono.</p>
      <SGroup label="Permisos del dispositivo">
        {rows.map((r) => (
          <SRow key={r.k} icon={r.icon} title={r.name} desc={r.desc}
            right={
              P[r.k]
                ? <button onClick={() => setPermission(r.k, false)} className="text-[11px] font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/30 rounded-full px-2.5 py-1 flex items-center gap-1"><Icon name="check" size={11} stroke={3} /> Activo</button>
                : <button onClick={() => ask(r.k)} className="text-xs font-semibold rounded-full px-3 py-1.5 text-white" style={{ background: "var(--accent)" }}>Permitir</button>
            } />
        ))}
      </SGroup>
      <p className="text-[11px] text-dim mt-3 px-1">Consulta el detalle de cada permiso en Permisos del dispositivo (documento legal).</p>
    </>
  );
}

// ============ Destacados ============
function Destacados() {
  const { s, unstarMsg, toast } = useStore();
  if (s.starred.length === 0) {
    return <p className="text-sm text-dim mt-4 px-1">Mantén presionado un mensaje en cualquier chat y elige Destacar para guardarlo aquí.</p>;
  }
  return (
    <SGroup label={`Mensajes guardados (${s.starred.length})`}>
      {s.starred.map((m) => (
        <SRow key={m.msgId} icon="star" title={m.text.length > 60 ? m.text.slice(0, 60) + "…" : m.text}
          desc={new Date(m.time).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          right={<IconButton name="trash" size={16} onClick={() => { unstarMsg(m.msgId); toast("Quitado de destacados"); }} label="Quitar" />} />
      ))}
    </SGroup>
  );
}

// ============ Ayuda ============
function Ayuda() {
  const { s, toast } = useStore();
  const faqs: [string, string][] = [
    ["¿Cómo registro mi cuenta?", "Con tu correo y una contraseña (gratis, sin tarjeta) o con tu número de teléfono si el SMS real está activado. Todo queda protegido en la nube."],
    ["¿Cómo invito a un amigo?", "En Nuevo chat › Invitar amigos. El enlace lleva tu código personal: cuando entre, quedarán conectados automáticamente y aparecerán en Chats."],
    ["¿Cómo armo mi Blynk?", "Publica en Blynk › «¿Qué estás pensando?» con foto o texto. Tus amigos verán tus publicaciones al instante y podrán dar me gusta y comentar."],
    ["¿Cómo uso Hey U! en mi computadora?", "Abre la misma página en tu PC y entra con tu mismo correo y contraseña: verás tus chats, tu feed y tus canales en grande."],
    ["¿Dónde está la guía completa?", "En Perfil › Guía de la app, o en Ajustes › Guía de la app. Ahí están los pasos de cada función."],
    ["¿Es para mayores de edad?", "Sí, solo para mayores de 18 años. Para tu familia puedes activar Controles Parentales."],
  ];
  return (
    <>
      <SGroup label="Preguntas frecuentes">
        {faqs.map(([q, a], i) => <Faq key={i} q={q} a={a} />)}
      </SGroup>
      <SGroup label="Contacto">
        <SRow icon="help" title="soporte@heyu.app" desc="Respondemos en menos de 24 h" onClick={() => toast("Abre tu correo y escribe a soporte@heyu.app")} />
      </SGroup>
      <div className="flex flex-col items-center mt-6 gap-2 opacity-80">
        <HeyULogo size={40} />
        <p className="text-[11px] text-dim">Hey U! v2.0 · Chatea, comparte y vive · Hecho en México</p>
        <p className="text-[10px] text-dim">© 2026 Grupo Gold Life Int. by J. Alberto Campos G. · Todos los derechos reservados</p>
      </div>
    </>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-white/5">
        <div className="flex-1 min-w-0"><p className="text-sm font-semibold">{q}</p></div>
        <span className="text-dim shrink-0 transition-transform" style={{ transform: open ? "rotate(90deg)" : undefined }}><Icon name="right" size={16} /></span>
      </button>
      {open && <p className="text-[13px] text-dim px-4 pb-3.5 leading-relaxed">{a}</p>}
    </div>
  );
}

// ============ Ventas y comisiones (vendedor) ============
function Ventas({ onOpen }: { onOpen: (s: Screen) => void }) {
  const { s, authUid } = useStore();
  const [orders, setOrders] = React.useState<Order[]>([]);
  useEffect(() => {
    if (!authUid) return;
    return subscribeOrdersForSeller(authUid, setOrders);
  }, [authUid]);

  const level = sellerLevelFor(s.salesCount);
  const liquidadas = orders.filter((o) => o.status === "liquidado");
  const porPagar = orders.filter((o) => o.status === "pagado" || o.status === "enviado" || o.status === "entregado");
  const saldo = porPagar.reduce((acc, o) => acc + o.sellerPayout, 0);
  const totalVentas = liquidadas.reduce((acc, o) => acc + o.sellerPayout, 0);
  const pctToNext = level.nextLevelSales ? Math.min(100, Math.round((level.salesCount / level.nextLevelSales) * 100)) : 100;

  return (
    <>
      <div className="rounded-3xl border border-line bg-surface p-4 mt-4">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl grid place-items-center text-white font-bold" style={{ background: (SELLER_LEVELS.find((l) => l.level === level.level)?.color) ?? "#4b5563" }}>
            {level.level}
          </span>
          <div className="flex-1">
            <p className="font-bold">Nivel {level.level} · {level.name}</p>
            <p className="text-[12px] text-dim">Comisión de la plataforma: <b style={{ color: "#60a5fa" }}>{level.commissionPct}%</b> por venta</p>
          </div>
        </div>
        {level.nextLevelSales && (
          <div className="mt-3">
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full grad rounded-full" style={{ width: `${pctToNext}%` }} />
            </div>
            <p className="text-[11px] text-dim mt-1.5">{level.nextLevelSales - level.salesCount} ventas más para el siguiente nivel y menor comisión</p>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 mt-4">
          <div className="rounded-2xl bg-surface2 border border-line p-3 text-center">
            <p className="text-lg font-bold">{s.salesCount}</p>
            <p className="text-[10px] text-dim">ventas liquidadas</p>
          </div>
          <div className="rounded-2xl bg-surface2 border border-line p-3 text-center">
            <p className="text-lg font-bold" style={{ color: "#60a5fa" }}>{money(saldo)}</p>
            <p className="text-[10px] text-dim">por liquidar</p>
          </div>
          <div className="rounded-2xl bg-surface2 border border-line p-3 text-center">
            <p className="text-lg font-bold">{money(totalVentas)}</p>
            <p className="text-[10px] text-dim">histórico pagado</p>
          </div>
        </div>
      </div>

      <SGroup label="Cómo funciona">
        <p className="text-[12px] text-dim px-4 pb-2 leading-relaxed">
          Cuando vendes en tus directos o catálogo, el comprador paga a la cuenta oficial de Hey U! (recibe los datos por mensaje). La plataforma retiene el dinero, y al confirmarse la entrega te liquida el total menos tu comisión de nivel. Cada venta liquidada sube tu nivel y baja tu comisión: 40% → 30% → 20% → 12% → 5%.
        </p>
        <SRow icon="file" title="Política de ventas, pagos y comisiones" onClick={() => openLegal("ventas")} />
      </SGroup>

      <SGroup label={`Pedidos de tus productos (${orders.length})`}>
        {orders.length === 0 && <p className="text-[12px] text-dim px-4 pb-2">Aún no tienes pedidos. Activa tu catálogo en un canal y promociona productos en tus directos.</p>}
        {orders.slice(0, 10).map((o) => (
          <div key={o.id} className="mx-3 mb-2 rounded-2xl border border-line bg-surface2 p-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold truncate">{o.productTitle}{o.qty > 1 ? ` ×${o.qty}` : ""}</p>
                <p className="text-[11px] text-dim">#{o.id.slice(0, 8).toUpperCase()} · {new Date(o.createdAt).toLocaleDateString("es-MX")}</p>
              </div>
              <div className="text-right">
                <p className="text-[13px] font-bold" style={{ color: "#60a5fa" }}>{money(o.sellerPayout)}</p>
                <p className="text-[10px] text-dim">de {money(o.total)} · com. {o.commissionPct}%</p>
              </div>
            </div>
            <span className="inline-block mt-2 text-[10px] font-bold px-2 py-1 rounded-full bg-white/10">{ORDER_STATUS_TEXT[o.status] ?? o.status}</span>
          </div>
        ))}
      </SGroup>
    </>
  );
}

// ============ Mis pedidos (comprador) ============
function MisPedidos() {
  const { s, authUid } = useStore();
  const [orders, setOrders] = React.useState<Order[]>([]);
  useEffect(() => {
    if (!authUid) return;
    return subscribeOrdersForBuyer(authUid, setOrders);
  }, [authUid]);

  return (
    <>
      <p className="text-[12px] text-dim px-1 mt-4 mb-2">Tus compras en Hey U! Shop. Los detalles de pago de cada pedido también llegan a tu chat con <b>Hey U! Oficial</b>.</p>
      {orders.length === 0 && (
        <div className="rounded-3xl border border-line bg-surface p-5">
          <EmptyState icon="bag" title="Sin pedidos todavía" desc="Compra desde el catálogo de un canal o desde el banner azul de un directo" />
        </div>
      )}
      <div className="space-y-2.5">
        {orders.map((o) => (
          <div key={o.id} className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-3">
              {o.productImage
                ? <MImg src={o.productImage} alt={o.productTitle} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                : <span className="w-14 h-14 rounded-xl bg-white/10 grid place-items-center shrink-0"><Icon name="bag" size={22} className="text-dim" /></span>}
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold truncate">{o.productTitle}{o.qty > 1 ? ` ×${o.qty}` : ""}</p>
                <p className="text-[11px] text-dim truncate">#{o.id.slice(0, 8).toUpperCase()} · {o.channelName ?? "Canal"} · {new Date(o.createdAt).toLocaleDateString("es-MX")}</p>
                <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: o.status === "entregado" || o.status === "liquidado" ? "rgba(34,197,94,.15)" : o.status === "cancelado" ? "rgba(244,63,94,.15)" : "rgba(37,99,235,.18)", color: o.status === "entregado" || o.status === "liquidado" ? "#4ade80" : o.status === "cancelado" ? "#fb7185" : "#60a5fa" }}>
                  {ORDER_STATUS_TEXT[o.status] ?? o.status}
                </span>
              </div>
              <p className="text-[15px] font-bold shrink-0" style={{ color: "#60a5fa" }}>{money(o.total)}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
