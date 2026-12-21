// Perfil: datos personales, contactos, acento, instalación PWA y más
"use client";
import React, { useState } from "react";
import { useStore } from "./store";
import { Avatar, IconButton, Modal, PrimaryButton, Sheet, Toggle } from "./ui";
import { Icon } from "./icons";
import { ACCENTS } from "./data";
import { GuideScreen } from "./guide";

export function ProfileSheet() {
  const { s, authUid, profileOpen, setProfileOpen, setSettingsOpen, updateMe, setAccent, openCamera, chatOfContact, openChat, askInstall, deferredInstall, logout, toast, closeCamera } = useStore();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.me.name);
  const [status, setStatus] = useState(s.me.status);
  const [notif, setNotif] = useState(true);
  const [dataSaver, setDataSaver] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const isStandalone = typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)").matches;
  const isIOS = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  const contacts = s.contacts.filter((c) => c.onHeyU);
  const myStories = s.stories.find((st) => st.userId === authUid)?.items.length ?? 0;

  return (
    <>
      <Sheet open={profileOpen} onClose={() => setProfileOpen(false)}>
        {/* Cabecera de perfil */}
        <div className="flex flex-col items-center text-center pt-2">
          <button
            onClick={() => openCamera({ mode: "photo", allowSwitch: true, onCapture: (r) => { if (r.kind === "image") updateMe({ photo: r.src }); } })}
            className="relative" aria-label="Cambiar foto de perfil">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={92} />
            <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full grad grid place-items-center text-white border-2 border-surface">
              <Icon name="camera" size={14} />
            </span>
          </button>
          <h3 className="text-xl font-bold mt-3">{s.me.name || "Invitado"}</h3>
          <p className="text-xs text-emerald-400 flex items-center gap-1 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> en línea
          </p>
          <p className="text-sm text-dim">{s.me.status}</p>
          <p className="text-xs text-dim mt-1 flex items-center gap-1">
            <Icon name="at" size={12} /> {s.email || s.phone || "Cuenta Hey U!"}
          </p>
          <p className="text-xs text-dim mt-0.5 flex items-center gap-1">
            <Icon name="phone" size={12} /> Hey U ID: @{s.me.handle.replace("@", "")}
          </p>
          <div className="grid grid-cols-3 gap-2 w-full mt-5">
            <StatBox icon="chat" value={s.chats.length} label="Chats" />
            <StatBox icon="status" value={myStories} label="Estados" />
            <StatBox icon="home" value={s.posts.filter((p) => p.userId === authUid).length} label="Publicaciones" />
          </div>
        </div>

        {/* Acciones rápidas */}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={() => { setEditing(true); }}
            className="flex items-center justify-center gap-2 bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold active:scale-95 transition">
            <Icon name="edit" size={16} /> Editar perfil
          </button>
          <button onClick={() => { if (deferredInstall) askInstall(); else if (isIOS) setIosHelp(true); else askInstall(); }}
            className="flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold active:scale-95 transition text-white"
            style={{ background: isStandalone ? "rgba(255,255,255,0.08)" : "linear-gradient(135deg, var(--accent), var(--accent2))" }}>
            <Icon name="download" size={16} /> {isStandalone ? "App instalada" : "Instalar app"}
          </button>
        </div>

        {/* Ajustes completos */}
        <button onClick={() => { setProfileOpen(false); setSettingsOpen(true); }}
          className="w-full mt-4 flex items-center gap-3 bg-surface2 border border-line rounded-3xl p-3.5 text-left hover:bg-white/5 transition">
          <span className="w-9 h-9 rounded-xl grad grid place-items-center text-white shrink-0"><Icon name="settings" size={18} /></span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Ajustes</span>
            <span className="block text-[11px] text-dim">Cuenta, privacidad, apariencia, permisos y más</span>
          </span>
          <Icon name="right" size={16} className="text-dim" />
        </button>

        {/* Guía de la app */}
        <button onClick={() => { setProfileOpen(false); setGuideOpen(true); }}
          className="w-full mt-2 flex items-center gap-3 bg-surface2 border border-line rounded-3xl p-3.5 text-left hover:bg-white/5 transition">
          <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name="help" size={18} /></span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Guía de la app</span>
            <span className="block text-[11px] text-dim">Cómo armar tu feed, invitar amigos y usar todo</span>
          </span>
          <Icon name="right" size={16} className="text-dim" />
        </button>

        {/* Color de acento */}
        <p className="text-xs font-bold text-dim uppercase tracking-wide mt-5 mb-2">Tu Vibe</p>
        <div className="flex gap-2.5">
          {ACCENTS.map((a) => (
            <button key={a.value} onClick={() => setAccent(a.value)}
              className={`w-10 h-10 rounded-full border-2 transition ${s.accent === a.value ? "border-white scale-110" : "border-transparent"}`}
              style={{ background: a.value }} aria-label={`Color ${a.name}`} />
          ))}
        </div>

        {/* Ajustes */}
        <p className="text-xs font-bold text-dim uppercase tracking-wide mt-5 mb-2">Ajustes</p>
        <div className="bg-surface2 border border-line rounded-3xl divide-y divide-line">
          <Row icon="bell" title="Notificaciones" desc="Alertas de mensajes y llamadas">
            <Toggle on={notif} onChange={setNotif} />
          </Row>
          <Row icon="zap" title="Ahorro de datos" desc="Reduce la calidad de videos">
            <Toggle on={dataSaver} onChange={setDataSaver} />
          </Row>
          <Row icon="qr" title="Mi código Hey U" desc="Comparte tu código para agregarte">
            <IconButton name="copy" onClick={() => toast("ID copiado")} label="Copiar ID" />
          </Row>
        </div>

        {/* Contactos */}
        <p className="text-xs font-bold text-dim uppercase tracking-wide mt-5 mb-2">Mis amigos ({contacts.length})</p>
        <div className="bg-surface2 border border-line rounded-3xl overflow-hidden">
          {contacts.length === 0 && (
            <p className="text-xs text-dim p-4">Aún no tienes amigos conectados. Cuando acepten tu invitación aparecerán aquí.</p>
          )}
          {contacts.map((c) => (
            <button key={c.id} onClick={() => { const chat = chatOfContact(c.id); openChat(chat.id); setProfileOpen(false); }}
              className="w-full flex items-center gap-3 p-3 hover:bg-white/5 text-left border-b border-line last:border-0">
              <Avatar name={c.name} grad={c.grad} photo={c.photo} size={38} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{c.name}</p>
                <p className="text-[11px] text-dim truncate">{c.bio ?? c.handle}</p>
              </div>
              <Icon name="chat" size={16} className="text-dim shrink-0" />
            </button>
          ))}
        </div>

        {/* Cerrar sesión + info */}
        <button onClick={() => setLogoutOpen(true)} className="w-full mt-5 text-rose-400 font-semibold text-sm bg-rose-500/10 border border-rose-500/30 rounded-2xl py-3">
          Cerrar sesión
        </button>
        <p className="text-center text-[11px] text-dim mt-4">Hey U! v2.0 · Cuentas reales en la nube · 18+</p>
      </Sheet>

      <GuideScreen open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Editar perfil */}
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar perfil">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold text-dim uppercase tracking-wide">Nombre</label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm mt-1" />
          </div>
          <div>
            <label className="text-xs font-bold text-dim uppercase tracking-wide">Mi estado</label>
            <input value={status} onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm mt-1" />
          </div>
          <PrimaryButton className="w-full" onClick={() => { updateMe({ name: name.trim() || s.me.name, status }); setEditing(false); toast("Perfil actualizado"); }}>
            Guardar cambios
          </PrimaryButton>
        </div>
      </Modal>

      {/* Instrucciones iOS */}
      <Modal open={iosHelp} onClose={() => setIosHelp(false)} title="Instalar en iPhone o iPad">
        <ol className="space-y-2.5 text-sm leading-relaxed list-decimal list-inside text-ink/90">
          <li>Abre esta página en <b>Safari</b>.</li>
          <li>Toca el botón <b>Compartir</b> (el cuadro con una flecha hacia arriba).</li>
          <li>Elige <b>Agregar a la pantalla de inicio</b>.</li>
          <li>Toca <b>Agregar</b>. Hey U! quedará instalado como app.</li>
        </ol>
        <PrimaryButton className="w-full mt-4" onClick={() => setIosHelp(false)}>Entendido</PrimaryButton>
      </Modal>

      {/* Cerrar sesión */}
      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Cerrar sesión">
        <p className="text-sm text-dim">Tu cuenta y tus chats quedan guardados en la nube; podrás entrar de nuevo con tu correo y contraseña.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={() => setLogoutOpen(false)} className="bg-surface2 border border-line rounded-2xl py-3 text-sm font-semibold">Cancelar</button>
          <button onClick={() => { setLogoutOpen(false); void logout(); }} className="bg-rose-500 text-white rounded-2xl py-3 text-sm font-bold">Cerrar sesión</button>
        </div>
      </Modal>
    </>
  );
}

function StatBox({ icon, value, label }: { icon: string; value: number; label: string }) {
  return (
    <div className="bg-surface2 border border-line rounded-2xl py-3 flex flex-col items-center gap-0.5">
      <Icon name={icon} size={16} className="text-dim" />
      <span className="font-bold text-lg leading-none">{value}</span>
      <span className="text-[10px] text-dim">{label}</span>
    </div>
  );
}

function Row({ icon, title, desc, children }: { icon: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-3.5">
      <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name={icon} size={17} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-[11px] text-dim">{desc}</p>
      </div>
      {children}
    </div>
  );
}
