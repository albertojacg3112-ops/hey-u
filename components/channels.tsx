// Módulo Canales: canales reales de texto — crea el tuyo, únete y publica
"use client";
import React, { useEffect, useState } from "react";
import { useStore } from "./store";
import type { Channel } from "./types";
import { EmptyState, Modal, PrimaryButton, useEscape } from "./ui";
import { Icon } from "./icons";
import { gradCss, timeAgo } from "./data";
import { subscribeChannelMessages } from "./cloud";

export function ChannelsTab() {
  const { s, openChannel } = useStore();
  const [createOpen, setCreateOpen] = useState(false);
  const joined = s.channels.filter((c) => c.joined);
  const explore = s.channels.filter((c) => !c.joined);

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Canales</h2>
        {joined.map((ch) => <ChannelCard key={ch.id} channel={ch} onOpen={() => openChannel(ch.id)} />)}
        {joined.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface p-5">
            <EmptyState icon="radio" title="Aún no sigues canales" desc="Crea el tuyo para tu banda o negocio, o únete a los canales de tus amigos" />
            <button onClick={() => setCreateOpen(true)}
              className="grad w-full text-white font-semibold rounded-2xl py-3 mt-2 active:scale-[.98] transition shadow-lg shadow-black/30">
              Crear mi canal
            </button>
          </div>
        )}
      </div>

      {explore.length > 0 && (
        <div className="px-4 pb-4">
          <p className="text-xs font-bold text-dim uppercase tracking-wide mb-2">Descubre canales</p>
          {explore.map((ch) => <ChannelCard key={ch.id} channel={ch} onOpen={() => openChannel(ch.id)} />)}
        </div>
      )}

      {joined.length > 0 && (
        <div className="px-4">
          <button onClick={() => setCreateOpen(true)}
            className="grad w-full text-white font-semibold rounded-2xl py-3.5 active:scale-[.98] transition shadow-lg shadow-black/30">
            Crear mi canal
          </button>
        </div>
      )}

      <CreateChannelModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function ChannelCard({ channel, onOpen }: { channel: Channel; onOpen: () => void }) {
  const { toggleJoinChannel, toast } = useStore();
  const lastContent = channel.description || "Canal nuevo";
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-3 p-3 mb-2 rounded-3xl bg-surface border border-line text-left active:scale-[.99] transition">
      <div className="w-12 h-12 rounded-2xl grid place-items-center text-white font-bold text-lg shrink-0" style={{ background: gradCss(channel.grad) }}>
        {channel.name.slice(0, 1)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold truncate">{channel.name}</span>
          {channel.ownerId === (channel as any).authUid && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>Tuyo</span>
          )}
        </div>
        <p className="text-xs text-dim truncate">{lastContent}</p>
        <p className="text-[11px] text-dim">{channel.members.toLocaleString("es-MX")} miembro{channel.members === 1 ? "" : "s"}</p>
      </div>
      {!channel.joined && (
        <span onClick={(e) => { e.stopPropagation(); toggleJoinChannel(channel.id); toast(`Te uniste a ${channel.name}`); }}
          className="text-xs font-bold px-3.5 py-2 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>
          Unirme
        </span>
      )}
      <Icon name="right" size={16} className="text-dim shrink-0" />
    </button>
  );
}

// ============ Crear canal ============
function CreateChannelModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createChannel, openChannel, toast } = useStore();
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { setName(""); setDesc(""); onClose(); };
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const id = await createChannel(name.trim(), desc.trim() || "Canal de Hey U!");
      toast("Canal creado");
      openChannel(id);
      close();
    } catch {
      toast("No se pudo crear el canal; revisa tu conexión");
    }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={close} title="Crear canal">
      <div className="space-y-3">
        <div>
          <label className="text-xs font-bold text-dim uppercase tracking-wide">Nombre</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mi banda, mi negocio, mis memes..."
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm mt-1" />
        </div>
        <div>
          <label className="text-xs font-bold text-dim uppercase tracking-wide">Descripción</label>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="De qué trata tu canal"
            className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none focus:border-white/30 text-sm mt-1 resize-none" />
        </div>
        <PrimaryButton onClick={() => void create()} disabled={!name.trim() || busy} className="w-full">
          {busy ? "Creando…" : "Crear canal"}
        </PrimaryButton>
        <p className="text-[11px] text-dim text-center">Publica lo que quieras: tus seguidores lo verán al instante.</p>
      </div>
    </Modal>
  );
}

// ============ Vista de canal ============
export function ChannelView({ channelId }: { channelId: string }) {
  const { s, authUid, openChannel, toggleJoinChannel, postToChannel, toast } = useStore();
  const ch = s.channels.find((c) => c.id === channelId);
  const [msgs, setMsgs] = useState<{ id: string; uid: string; name: string; grad?: [string, string]; text: string; time: number }[]>([]);
  const [broadcast, setBroadcast] = useState("");
  const [busy, setBusy] = useState(false);
  useEscape(() => openChannel(null), true);

  // Mensajes del canal en tiempo real
  useEffect(() => {
    if (!channelId) return;
    return subscribeChannelMessages(channelId, setMsgs);
  }, [channelId]);

  if (!ch) return null;

  const doBroadcast = async () => {
    if (!broadcast.trim() || busy) return;
    setBusy(true);
    try {
      await postToChannel(channelId, broadcast.trim());
      setBroadcast("");
      toast("Publicado en el canal");
    } catch {
      toast("No se pudo publicar; revisa tu conexión");
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      {/* Encabezado */}
      <div className="glass border-b border-line flex items-center gap-3 px-3 pt-[max(env(safe-area-inset-top),10px)] pb-3 z-10">
        <button onClick={() => openChannel(null)} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver">
          <Icon name="left" size={20} />
        </button>
        <div className="w-10 h-10 rounded-xl grid place-items-center text-white font-bold" style={{ background: gradCss(ch.grad) }}>
          {ch.name.slice(0, 1)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-sm truncate">{ch.name}</p>
            {ch.ownerId === authUid && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>Tuyo</span>
            )}
          </div>
          <p className="text-[11px] text-dim">{ch.members.toLocaleString("es-MX")} miembro{ch.members === 1 ? "" : "s"}</p>
        </div>
        {ch.ownerId !== authUid && (
          <button onClick={() => { toggleJoinChannel(ch.id); toast(ch.joined ? "Saliste del canal" : "Te uniste al canal"); }}
            className={`text-xs font-bold px-3.5 py-2 rounded-full shrink-0 ${ch.joined ? "bg-white/10 text-dim" : "text-white"}`}
            style={!ch.joined ? { background: "var(--accent)" } : undefined}>
            {ch.joined ? "Salir" : "Unirme"}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto chat-dots px-4 py-4 space-y-3 pb-24">
        <div className="p-4 rounded-3xl bg-surface border border-line">
          <p className="text-sm text-dim">{ch.description || "Canal sin descripción"}</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            {ch.ownerName && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10">Por {ch.ownerName}</span>}
            {ch.joined && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: "var(--accent)" }}>Miembro</span>}
          </div>
        </div>

        {/* Publicaciones del canal */}
        {msgs.length === 0 && (
          <p className="text-center text-xs text-dim py-6">Aún no hay publicaciones. {ch.joined ? "¡Manda la primera!" : "Únete para ver más."}</p>
        )}
        {msgs.map((p) => {
          const mine = p.uid === authUid;
          return (
            <div key={p.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {!mine && <span className="text-[10px] text-dim px-1">{p.name || "Usuario"}</span>}
              <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-snug ${mine ? "text-white rounded-br-md" : "bg-surface2 rounded-bl-md"}`}
                style={mine ? { background: "linear-gradient(135deg, var(--accent), var(--accent2))" } : undefined}>
                {p.text}
                <span className="block text-[10px] opacity-70 text-right mt-1">{timeAgo(p.time)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Publicar en el canal */}
      {ch.joined && (
        <div className="glass border-t border-line px-3 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] flex items-center gap-2">
          <input
            value={broadcast} onChange={(e) => setBroadcast(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void doBroadcast(); }}
            placeholder="Publica algo a tus seguidores..."
            className="flex-1 bg-surface border border-line rounded-full px-4 py-3 text-sm outline-none placeholder:text-dim"
          />
          <button onClick={() => void doBroadcast()} disabled={!broadcast.trim() || busy}
            className="grad w-11 h-11 rounded-full grid place-items-center text-white disabled:opacity-40 shrink-0" aria-label="Publicar">
            <Icon name="send" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
