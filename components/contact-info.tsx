// Información de contacto y de grupo: se abre al tocar el nombre dentro del chat.
// Muestra todo lo que el contacto permite ver: datos, multimedia, enlaces y archivos.
"use client";
import React, { useMemo, useState } from "react";
import { MImg, MVideo } from "./media-view";
import { useStore } from "./store";
import type { Chat, Contact, ID, Message } from "./types";
import { Avatar, GroupAvatar, IconButton } from "./ui";
import { Icon } from "./icons";
import { timeAgo } from "./data";

// ============ Info de contacto (chat 1 a 1) ============
export function ContactInfo({ contactId, onClose }: { contactId: ID; onClose: () => void }) {
  const { s, contactById, setCall, blockContact, unblockContact, toast } = useStore();
  const [lightbox, setLightbox] = useState<Message | null>(null);
  const contact = contactById(contactId);
  if (!contact) return null;

  const blocked = s.blocked.includes(contact.id);
  const dmChat = s.chats.find((c) => c.type === "dm" && c.members[0] === contact.id);

  const { media, links, files } = useMemo(() => collectShared(s.chats, contact.id), [s.chats, contact.id]);

  const call = (kind: "audio" | "video") => {
    setCall({ peerId: contact.id, peerKind: "contact", kind, direction: "out", phase: "outgoing", startedAt: Date.now() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      <div className="glass border-b border-line flex items-center gap-1 px-2 pt-[max(env(safe-area-inset-top),10px)] pb-2 z-10">
        <IconButton name="left" onClick={onClose} label="Volver al chat" />
        <p className="font-semibold text-sm flex-1">Información del contacto</p>
        <IconButton name="more" onClick={() => toast("Opciones de contacto")} label="Más" />
      </div>

      <div className="flex-1 overflow-y-auto pb-10">
        {/* Cabecera */}
        <div className="relative">
          <div className="absolute inset-x-0 top-0 h-40" style={{ background: `linear-gradient(180deg, ${contact.grad[0]}33, transparent)` }} />
          <div className="relative flex flex-col items-center pt-6 px-6 text-center">
            <Avatar name={contact.name} grad={contact.grad} photo={contact.photo} size={104} />
            <h2 className="text-2xl font-bold mt-3">{contact.name}</h2>
            <p className="text-sm mt-1 flex items-center gap-1.5">
              {contact.online ? (
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> (en línea)
                </span>
              ) : (
                <span className="text-dim">Visto {contact.lastSeenMin ? timeAgo(Date.now() - contact.lastSeenMin * 60000) : "hace un rato"}</span>
              )}
            </p>
            {contact.bio && <p className="text-sm text-dim mt-2 max-w-[280px]">{contact.bio}</p>}
          </div>
        </div>

        {/* Datos */}
        <div className="bg-surface2 border border-line rounded-3xl mx-4 mt-5 divide-y divide-line overflow-hidden">
          {contact.phone && (
            <InfoRow icon="phone" title={contact.phone} desc="Número de celular" />
          )}
          <InfoRow icon="at" title={contact.handle} desc="Usuario en Hey U!" />
          <InfoRow icon="status" title={contact.onHeyU === false ? "Invitado por SMS" : "Usa Hey U!"} desc="Disponibilidad de la app" />
        </div>

        {/* Acciones rápidas */}
        <div className="grid grid-cols-3 gap-2 mx-4 mt-3">
          <QuickAction icon="chat" label="Mensaje" onClick={onClose} />
          <QuickAction icon="phone" label="Llamada" onClick={() => call("audio")} />
          <QuickAction icon="video" label="Video" onClick={() => call("video")} />
        </div>

        {/* Multimedia compartida */}
        <SectionTitle title="Multimedia compartida" count={media.length} />
        {media.length === 0 ? (
          <p className="text-xs text-dim px-5">Todavía no hay fotos ni videos de {contact.name.split(" ")[0]} en este chat.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 px-4 mt-2">
            {media.map((m) => (
              <button key={m.id} onClick={() => setLightbox(m)} className="relative aspect-square rounded-xl overflow-hidden bg-surface2 active:scale-95 transition">
                {m.kind === "video" ? (
                  <>
                    <MVideo src={m.media} className="w-full h-full object-cover" muted playsInline />
                    <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-black/60 grid place-items-center text-white">
                      <Icon name="play" size={12} fill />
                    </span>
                  </>
                ) : (
                  <MImg src={m.media} alt="Foto compartida" className="w-full h-full object-cover" />
                )}
              </button>
            ))}
          </div>
        )}

        {/* Enlaces */}
        {links.length > 0 && (
          <>
            <SectionTitle title="Enlaces compartidos" count={links.length} />
            <div className="px-4 mt-1 space-y-2">
              {links.map((m) => (
                <a key={m.id} href={m.link?.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-3 bg-surface2 border border-line rounded-2xl p-3 active:scale-[.99] transition">
                  <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0 text-white" style={{ background: "var(--accent)" }}>
                    <Icon name="link" size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{m.link?.title}</span>
                    <span className="block text-[11px] text-dim truncate">{m.link?.url}</span>
                  </span>
                </a>
              ))}
            </div>
          </>
        )}

        {/* Archivos */}
        {files.length > 0 && (
          <>
            <SectionTitle title="Archivos" count={files.length} />
            <div className="px-4 mt-1 space-y-2">
              {files.map((m) => (
                <div key={m.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-2xl p-3">
                  <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center shrink-0"><Icon name="file" size={16} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{m.file?.name}</span>
                    <span className="block text-[11px] text-dim">{m.file?.size}</span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Nota de privacidad */}
        <div className="mx-4 mt-5 bg-surface border border-line rounded-2xl p-3.5 flex gap-2.5">
          <Icon name="shield" size={16} className="text-dim shrink-0 mt-0.5" />
          <p className="text-[11px] text-dim leading-relaxed">
            Solo verás la información que {contact.name.split(" ")[0]} decide compartir contigo: foto de perfil, bio, estado y lo que les envién por chat.
          </p>
        </div>

        {/* Acciones de cuenta */}
        <div className="bg-surface2 border border-line rounded-3xl mx-4 mt-4 divide-y divide-line overflow-hidden">
          <button onClick={() => { if (blocked) unblockContact(contact.id); else blockContact(contact.id); }}
            className="w-full flex items-center gap-3 p-3.5 text-left active:bg-white/5">
            <Icon name="ban" size={17} className={blocked ? "text-emerald-400" : "text-rose-400"} />
            <span className="flex-1 text-sm font-medium">{blocked ? "Desbloquear contacto" : "Bloquear contacto"}</span>
          </button>
          <button onClick={() => toast("Reporte enviado. Gracias por ayudar a la comunidad")}
            className="w-full flex items-center gap-3 p-3.5 text-left active:bg-white/5">
            <Icon name="info" size={17} className="text-amber-400" />
            <span className="flex-1 text-sm font-medium">Reportar contacto</span>
          </button>
        </div>
      </div>

      {/* Visor de multimedia */}
      {lightbox && (
        <div className="fixed inset-0 z-[80] bg-black/95 flex flex-col" onClick={() => setLightbox(null)}>
          <div className="flex items-center justify-between p-3 pt-[max(env(safe-area-inset-top),12px)]">
            <span className="text-white/80 text-sm">{lightbox.kind === "video" ? "Video" : "Foto"} · {timeAgo(lightbox.time)}</span>
            <IconButton name="x" onClick={() => setLightbox(null)} className="text-white" label="Cerrar" />
          </div>
          <div className="flex-1 grid place-items-center p-4" onClick={(e) => e.stopPropagation()}>
            {lightbox.kind === "video"
              ? <MVideo src={lightbox.media} controls autoPlay playsInline className="max-w-full max-h-full rounded-2xl" />
              : <MImg src={lightbox.media} alt="Multimedia" className="max-w-full max-h-full rounded-2xl" />}
          </div>
          <div className="p-4" />
        </div>
      )}
    </div>
  );
}

// ============ Info de grupo ============
export function GroupInfo({ chatId, onClose }: { chatId: ID; onClose: () => void }) {
  const { s, contactById, setCall, toast } = useStore();
  const [lightbox, setLightbox] = useState<Message | null>(null);
  const chat = s.chats.find((c) => c.id === chatId);
  if (!chat || chat.type !== "group") return null;
  const members = chat.members.map((id) => contactById(id)).filter(Boolean) as Contact[];
  const { media, links, files } = useMemo(() => collectSharedGroup(chat), [chat]);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      <div className="glass border-b border-line flex items-center gap-1 px-2 pt-[max(env(safe-area-inset-top),10px)] pb-2 z-10">
        <IconButton name="left" onClick={onClose} label="Volver al chat" />
        <p className="font-semibold text-sm flex-1">Información del grupo</p>
        <IconButton name="more" onClick={() => toast("Opciones del grupo")} label="Más" />
      </div>

      <div className="flex-1 overflow-y-auto pb-10">
        <div className="flex flex-col items-center pt-6 px-6 text-center">
          <GroupAvatar name={chat.name ?? "Grupo"} grad={["#8b5cf6", "#22d3ee"]} size={104} />
          <h2 className="text-2xl font-bold mt-3">{chat.name}</h2>
          <p className="text-sm text-dim mt-1">{chat.members.length + 1} participantes · incluyéndote</p>
        </div>

        <div className="grid grid-cols-3 gap-2 mx-4 mt-5">
          <QuickAction icon="phone" label="Llamada" onClick={() => { setCall({ peerId: chat.id, peerKind: "group", kind: "audio", direction: "out", phase: "outgoing", startedAt: Date.now() }); onClose(); }} />
          <QuickAction icon="video" label="Video" onClick={() => { setCall({ peerId: chat.id, peerKind: "group", kind: "video", direction: "out", phase: "outgoing", startedAt: Date.now(), participants: chat.members }); onClose(); }} />
          <QuickAction icon="bell" label={chat.muted ? "Activar" : "Silenciar"} onClick={() => toast(chat.muted ? "Notificaciones activadas" : "Grupo silenciado")} />
        </div>

        <SectionTitle title="Participantes" count={members.length + 1} />
        <div className="px-4 mt-1 space-y-1">
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5">
            <Avatar name={s.me.name || "Tú"} grad={s.me.grad} photo={s.me.photo} size={40} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Tú</p>
              <p className="text-[11px] text-dim">Administrador</p>
            </div>
          </div>
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/5">
              <span className="relative">
                <Avatar name={m.name} grad={m.grad} photo={m.photo} size={40} />
                {m.online && <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[var(--bg)]" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{m.name}</p>
                <p className="text-[11px] text-dim truncate">{m.online ? "en línea" : m.handle}</p>
              </div>
            </div>
          ))}
        </div>

        <SectionTitle title="Multimedia compartida" count={media.length} />
        {media.length === 0 ? (
          <p className="text-xs text-dim px-5">Aún no hay fotos ni videos en este grupo.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 px-4 mt-2">
            {media.map((m) => (
              <button key={m.id} onClick={() => setLightbox(m)} className="relative aspect-square rounded-xl overflow-hidden bg-surface2 active:scale-95 transition">
                {m.kind === "video" ? (
                  <>
                    <MVideo src={m.media} className="w-full h-full object-cover" muted playsInline />
                    <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-black/60 grid place-items-center text-white">
                      <Icon name="play" size={12} fill />
                    </span>
                  </>
                ) : (
                  <MImg src={m.media} alt="Foto del grupo" className="w-full h-full object-cover" />
                )}
              </button>
            ))}
          </div>
        )}

        {links.length > 0 && (
          <>
            <SectionTitle title="Enlaces compartidos" count={links.length} />
            <div className="px-4 mt-1 space-y-2">
              {links.map((m) => (
                <a key={m.id} href={m.link?.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-3 bg-surface2 border border-line rounded-2xl p-3">
                  <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0 text-white" style={{ background: "var(--accent)" }}>
                    <Icon name="link" size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{m.link?.title}</span>
                    <span className="block text-[11px] text-dim truncate">{m.link?.url}</span>
                  </span>
                </a>
              ))}
            </div>
          </>
        )}

        {files.length > 0 && (
          <>
            <SectionTitle title="Archivos" count={files.length} />
            <div className="px-4 mt-1 space-y-2">
              {files.map((m) => (
                <div key={m.id} className="flex items-center gap-3 bg-surface2 border border-line rounded-2xl p-3">
                  <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center shrink-0"><Icon name="file" size={16} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{m.file?.name}</span>
                    <span className="block text-[11px] text-dim">{m.file?.size}</span>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-[80] bg-black/95 flex flex-col" onClick={() => setLightbox(null)}>
          <div className="flex items-center justify-between p-3 pt-[max(env(safe-area-inset-top),12px)]">
            <span className="text-white/80 text-sm">{lightbox.kind === "video" ? "Video" : "Foto"} · {timeAgo(lightbox.time)}</span>
            <IconButton name="x" onClick={() => setLightbox(null)} className="text-white" label="Cerrar" />
          </div>
          <div className="flex-1 grid place-items-center p-4" onClick={(e) => e.stopPropagation()}>
            {lightbox.kind === "video"
              ? <MVideo src={lightbox.media} controls autoPlay playsInline className="max-w-full max-h-full rounded-2xl" />
              : <MImg src={lightbox.media} alt="Multimedia" className="max-w-full max-h-full rounded-2xl" />}
          </div>
          <div className="p-4" />
        </div>
      )}
    </div>
  );
}

// ============ Utilidades ============
function collectShared(chats: Chat[], contactId: ID) {
  const chat = chats.find((c) => c.type === "dm" && c.members[0] === contactId);
  return sharedFrom(chat ? chat.messages.filter((m) => m.from === contactId) : []);
}

function collectSharedGroup(chat: Chat) {
  return sharedFrom(chat.messages.filter((m) => m.from !== "me"));
}

function sharedFrom(msgs: Message[]) {
  const media = msgs.filter((m) => (m.kind === "image" || m.kind === "video") && !!m.media);
  const links = msgs.filter((m) => m.kind === "link" && !!m.link);
  const files = msgs.filter((m) => m.kind === "file" && !!m.file);
  return { media, links, files };
}

function InfoRow({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="flex items-center gap-3 p-3.5">
      <span className="w-9 h-9 rounded-xl bg-white/5 grid place-items-center text-dim shrink-0"><Icon name={icon} size={16} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{title}</p>
        <p className="text-[11px] text-dim">{desc}</p>
      </div>
    </div>
  );
}

function QuickAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="flex flex-col items-center gap-1.5 bg-surface2 border border-line rounded-2xl py-3.5 active:scale-95 transition">
      <span className="w-10 h-10 rounded-full grad grid place-items-center text-white"><Icon name={icon} size={18} /></span>
      <span className="text-[11px] font-semibold">{label}</span>
    </button>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <p className="text-xs font-bold text-dim uppercase tracking-wide px-5 mt-6 mb-1 flex items-center gap-2">
      {title}
      {typeof count === "number" && <span className="bg-white/10 rounded-full px-2 py-0.5 text-[10px]">{count}</span>}
    </p>
  );
}
