// Módulo Zyless: canales con catálogo de productos, directos con
// banner de venta en directos, fotos, videos, archivos y
// previsualización de enlaces con imagen. Todo real en la nube.
"use client";
import React, { useEffect, useRef, useState } from "react";
import { useStore } from "./store";
import type { CatalogProduct } from "./types";
import { EmptyState, AdCard, IconButton, Modal, PrimaryButton, Sheet, useEscape } from "./ui";
import { Icon } from "./icons";
import { gradCss, money, timeAgo, fileSizeStr } from "./data";
import { subscribeChannelMessages, type ChannelMsg, touchChannelLast, subscribeProducts, deleteProductCloud, updateProductCloud, startLiveCloud, subscribeAds, adsFor, subscribeMuestrasOn, type AdDoc } from "./cloud";
import { LinkPreviewCard, fetchLinkMeta, firstUrl } from "./link-preview";
import { uploadMediaFile } from "./storage";
import { MImg, MVideo, MFileLink } from "./media-view";
import { LiveOverlay } from "./live";
import { buyProduct } from "./shop";
import { ActionSheet, ConfirmSheet, EditSheet, EditedTag, useLongPress, type MenuAction } from "./actions";
import { MuestrasZyless } from "./muestras";

export function ChannelsTab() {
  const { s, openChannel } = useStore();
  const [createOpen, setCreateOpen] = useState(false);
  // Publicidad destinada a Zyless (o a todas las secciones)
  const [allAds, setAllAds] = useState<AdDoc[]>([]);
  useEffect(() => subscribeAds(setAllAds), []);
  const adZyless = adsFor(allAds, "zyless")[0];
  // Interruptor maestro de las muestras de la comunidad (panel admin)
  const [muestrasOn, setMuestrasOn] = useState(true);
  useEffect(() => subscribeMuestrasOn(setMuestrasOn), []);
  const joined = s.channels.filter((c) => c.joined);
  const explore = s.channels.filter((c) => !c.joined);
  const liveOpen = s.channels.filter((c) => c.live?.active);

  return (
    <div className="flex-1 overflow-y-auto pb-28">
      <div className="px-4 py-3">
        <h2 className="text-xl font-bold mb-3">Zyless</h2>
        {/* Sin canales reales: se muestran canales de muestra para que
            el usuario vea lo que puede hacer en Zyless */}
        {s.channels.length === 0 && muestrasOn && <MuestrasZyless onCrear={() => setCreateOpen(true)} />}
        {liveOpen.map((ch) => (
          <button key={"live-" + ch.id} onClick={() => openChannel(ch.id)}
            className="w-full flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 mb-2 active:scale-[.99] transition">
            <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-red-600 text-white flex items-center gap-1.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
            </span>
            <span className="text-sm font-semibold text-white truncate flex-1 text-left">{ch.name}: {ch.live?.hostName} transmite</span>
            <span className="text-[11px] text-white/70 shrink-0 flex items-center gap-1"><Icon name="eye" size={13} /> {ch.live?.viewers ?? 0}</span>
          </button>
        ))}
        {joined.map((ch) => <ChannelCard key={ch.id} channel={ch} onOpen={() => openChannel(ch.id)} />)}
        {joined.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface p-5">
            <EmptyState icon="radio" title="Aún no sigues canales" desc="Crea el tuyo para tu banda o negocio, vende en directos y únete a los canales de tus amigos" />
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
          {/* Publicidad destinada a Zyless */}
          {adZyless && <div className="mt-2"><AdCard ad={adZyless} /></div>}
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

// ============ Tarjeta de canal (press largo = opciones) ============
function ChannelCard({ channel, onOpen }: { channel: any; onOpen: () => void }) {
  const { authUid, toggleJoinChannel, deleteChannel, toast } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const isOwner = !!authUid && channel.ownerId === authUid;
  const lastContent = (channel as any).lastContent || channel.description || "Canal nuevo";
  // Press largo (o doble clic / clic derecho): abre el menú del canal.
  // Así puedes eliminarlo si te equivocaste, sin entrar al canal.
  const press = useLongPress(() => setMenuOpen(true));
  const menuActions: MenuAction[] = [
    ...(isOwner ? [{ icon: "trash" as const, label: "Eliminar canal", danger: true, onClick: () => setConfirmDel(true) }] : []),
    ...(channel.joined && !isOwner ? [{ icon: "right" as const, label: "Salir del canal", onClick: () => { toggleJoinChannel(channel.id); toast(`Saliste de ${channel.name}`); } }] : []),
    ...(!channel.joined ? [{ icon: "plus" as const, label: "Unirme al canal", onClick: () => { toggleJoinChannel(channel.id); toast(`Te uniste a ${channel.name}`); } }] : []),
  ];
  return (
    <>
      <button onClick={onOpen} {...press} className="w-full flex items-center gap-3 p-3 mb-2 rounded-3xl bg-surface border border-line text-left active:scale-[.99] transition">
        <div className="w-12 h-12 rounded-2xl grid place-items-center text-white font-bold text-lg shrink-0" style={{ background: gradCss(channel.grad) }}>
          {channel.name.slice(0, 1)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold truncate">{channel.name}</span>
            {channel.hasCatalog && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white shrink-0" style={{ background: "#2563eb" }}>SHOP</span>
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
      {/* Menú del canal: eliminar (dueño), salir o unirme */}
      <ActionSheet open={menuOpen} onClose={() => setMenuOpen(false)} title={`Opciones de «${channel.name}»`} actions={menuActions} />
      <ConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={async () => { await deleteChannel(channel.id); setConfirmDel(false); }}
        label={`el canal "${channel.name}" con TODAS sus publicaciones y productos`}
      />
    </>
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
        <p className="text-[11px] text-dim text-center">Publica lo que quieras: tus seguidores lo verán al instante. Puedes activar tu catálogo y vender en directos.</p>
      </div>
    </Modal>
  );
}

// ============ Vista de canal ============
export function ChannelView({ channelId }: { channelId: string }) {
  const { s, authUid, openChannel, toggleJoinChannel, postToChannel, toast } = useStore();
  const ch = s.channels.find((c) => c.id === channelId);
  const [msgs, setMsgs] = useState<ChannelMsg[]>([]);
  const [broadcast, setBroadcast] = useState("");
  const [linkMeta, setLinkMeta] = useState<{ title: string; desc?: string; image?: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [startLiveOpen, setStartLiveOpen] = useState(false);
  const imgRef = useRef<HTMLInputElement | null>(null);
  const vidRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  useEscape(() => openChannel(null), true);

  // Mensajes del canal en tiempo real
  useEffect(() => {
    if (!channelId) return;
    return subscribeChannelMessages(channelId, setMsgs);
  }, [channelId]);

  // Previsualización del enlace pegado (con imagen)
  const urlInInput = firstUrl(broadcast);
  useEffect(() => {
    if (!urlInInput) { setLinkMeta(null); return; }
    let alive = true;
    const t = window.setTimeout(() => {
      fetchLinkMeta(urlInInput).then((m) => { if (alive) setLinkMeta(m); }).catch(() => { if (alive) setLinkMeta(null); });
    }, 500);
    return () => { alive = false; window.clearTimeout(t); };
  }, [urlInInput]);

  if (!ch) return null;
  const isOwner = ch.ownerId === authUid;

  const doBroadcast = async () => {
    if ((!broadcast.trim() && !linkMeta) || busy) return;
    setBusy(true);
    try {
      const text = broadcast.trim();
      const data: any = { text: text || linkMeta!.title };
      const norm = (u: string) => u.replace(/\/+$/, "").toLowerCase();
      if (linkMeta && (norm(text) === norm(linkMeta.url) || norm(firstUrl(text) ?? "") === norm(linkMeta.url))) {
        data.kind = "link";
        data.link = { url: linkMeta.url, title: linkMeta.title, desc: linkMeta.desc, image: linkMeta.image };
      }
      await postToChannel(channelId, data);
      await touchChannelLast(channelId, data.text.slice(0, 90));
      setBroadcast("");
      setLinkMeta(null);
      toast("Publicado en el canal");
    } catch {
      toast("No se pudo publicar; revisa tu conexión");
    }
    setBusy(false);
  };

  const sendFile = async (file: File, kind: "image" | "video" | "file") => {
    if (!authUid) return;
    setUploading(kind === "file" ? "Subiendo archivo…" : kind === "video" ? "Subiendo video…" : "Subiendo foto…");
    try {
      const res = await uploadMediaFile(authUid, file, (pct) => setUploading(`${pct}%`));
      const text = kind === "image" ? "Foto" : kind === "video" ? "Video" : file.name;
      await postToChannel(channelId, {
        text,
        kind: res.kind === "image" ? "image" : res.kind === "video" ? "video" : "file",
        media: res.url,
        file: res.kind === "file" ? { name: file.name, size: fileSizeStr(file.size), mime: file.type } : undefined,
      });
      await touchChannelLast(channelId, text.slice(0, 90));
      toast("Publicado");
    } catch (e: any) {
      toast(e?.message ?? "No se pudo subir el archivo");
    }
    setUploading(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] lg:left-auto lg:w-[460px] xl:w-[520px] lg:shadow-2xl lg:border-l lg:border-line">
      {/* Encabezado */}
      <div className="glass border-b border-line flex items-center gap-2 px-2 pt-[max(env(safe-area-inset-top),10px)] pb-2 z-10">
        <button onClick={() => openChannel(null)} className="p-2 rounded-full hover:bg-white/10" aria-label="Volver">
          <Icon name="left" size={20} />
        </button>
        <div className="w-10 h-10 rounded-xl grid place-items-center text-white font-bold" style={{ background: gradCss(ch.grad) }}>
          {ch.name.slice(0, 1)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-sm truncate">{ch.name}</p>
            {isOwner && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>Tuyo</span>
            )}
          </div>
          <p className="text-[11px] text-dim">{ch.members.toLocaleString("es-MX")} miembro{ch.members === 1 ? "" : "s"}</p>
        </div>
        {/* Catálogo */}
        <button onClick={() => (isOwner ? setCatalogOpen(true) : setShopOpen(true))}
          className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-2 rounded-full bg-white/10 shrink-0" aria-label="Catálogo">
          <Icon name="store" size={15} /> Catálogo
        </button>
        {isOwner && !ch.live?.active && (
          <button onClick={() => setStartLiveOpen(true)} className="w-9 h-9 rounded-full grid place-items-center bg-red-600 text-white shrink-0" aria-label="Iniciar directo">
            <Icon name="radio" size={16} />
          </button>
        )}
        {!isOwner && (
          <button onClick={() => { toggleJoinChannel(ch.id); toast(ch.joined ? "Saliste del canal" : "Te uniste al canal"); }}
            className={`text-xs font-bold px-3 py-2 rounded-full shrink-0 ${ch.joined ? "bg-white/10 text-dim" : "text-white"}`}
            style={!ch.joined ? { background: "var(--accent)" } : undefined}>
            {ch.joined ? "Salir" : "Unirme"}
          </button>
        )}
      </div>

      {/* Directo activo en este canal */}
      {ch.live?.active && (
        <button onClick={() => setLiveOpen(true)}
          className="mx-3 mt-2 flex items-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 active:scale-[.99] transition">
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO
          </span>
          <span className="text-[13px] font-semibold truncate flex-1 text-left">{ch.live.hostName} está transmitiendo</span>
          <span className="text-[11px] text-dim flex items-center gap-1"><Icon name="eye" size={13} /> {ch.live.viewers}</span>
        </button>
      )}

      <div className="flex-1 overflow-y-auto chat-dots px-4 py-4 space-y-3">
        <div className="p-4 rounded-3xl bg-surface border border-line">
          <p className="text-sm text-dim">{ch.description || "Canal sin descripción"}</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            {ch.ownerName && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10">Por {ch.ownerName}</span>}
            {ch.hasCatalog && (
              <button onClick={() => (isOwner ? setCatalogOpen(true) : setShopOpen(true))} className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: "#2563eb" }}>
                Catálogo de venta
              </button>
            )}
            {ch.joined && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full text-white" style={{ background: "var(--accent)" }}>Miembro</span>}
          </div>
        </div>

        {msgs.length === 0 && (
          <p className="text-center text-xs text-dim py-6">Aún no hay publicaciones. {ch.joined ? "¡Manda la primera!" : "Únete para ver más."}</p>
        )}
        {msgs.map((p) => <ChannelPost key={p.id} msg={p} channelId={channelId} canModerate={isOwner} />)}
      </div>

      {/* Publicar en el canal */}
      {ch.joined && (
        <div className="glass border-t border-line px-3 pt-2 pb-[max(env(safe-area-inset-bottom),10px)]">
          {uploading && (
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full grad rounded-full transition-all" style={{ width: uploading.includes("%") ? uploading.replace("%", "") + "%" : "30%" }} />
              </div>
              <span className="text-[11px] text-dim">{uploading}</span>
            </div>
          )}
          {linkMeta && (
            <div className="relative mb-2">
              <LinkPreviewCard meta={linkMeta} compact />
              <button onClick={() => setLinkMeta(null)} className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 grid place-items-center text-white" aria-label="Quitar preview">
                <Icon name="x" size={14} />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button onClick={() => imgRef.current?.click()} className="p-2 rounded-full text-dim hover:bg-white/10" aria-label="Subir foto"><Icon name="image" size={19} /></button>
            <button onClick={() => vidRef.current?.click()} className="p-2 rounded-full text-dim hover:bg-white/10" aria-label="Subir video"><Icon name="video" size={19} /></button>
            <button onClick={() => fileRef.current?.click()} className="p-2 rounded-full text-dim hover:bg-white/10" aria-label="Subir archivo"><Icon name="clip" size={19} /></button>
            <input value={broadcast} onChange={(e) => setBroadcast(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void doBroadcast(); }}
              placeholder="Publica, pega un link o sube fotos…"
              className="flex-1 bg-surface border border-line rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-dim min-w-0"
            />
            <button onClick={() => void doBroadcast()} disabled={(!broadcast.trim() && !linkMeta) || busy}
              className="grad w-10 h-10 rounded-full grid place-items-center text-white disabled:opacity-40 shrink-0" aria-label="Publicar">
              <Icon name="send" size={17} />
            </button>
          </div>
          <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendFile(f, "image"); }} />
          <input ref={vidRef} type="file" accept="video/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendFile(f, "video"); }} />
          <input ref={fileRef} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendFile(f, "file"); }} />
        </div>
      )}

      {isOwner && <CatalogManager channelId={channelId} open={catalogOpen} onClose={() => setCatalogOpen(false)} />}
      {!isOwner && <CatalogShop channelId={channelId} open={shopOpen} onClose={() => setShopOpen(false)} />}
      {isOwner && <StartLiveSheet channelId={channelId} open={startLiveOpen} onClose={() => setStartLiveOpen(false)} onStart={() => { setStartLiveOpen(false); setLiveOpen(true); }} />}
      {liveOpen && <LiveOverlay channelId={channelId} onClose={() => setLiveOpen(false)} />}
    </div>
  );
}

// ============ Publicación del canal (press largo = editar/borrar) ============
// El autor puede editar y borrar las suyas; el DUEÑO del canal puede
// borrar cualquier publicación para moderar su canal.
function ChannelPost({ msg, channelId, canModerate }: { msg: ChannelMsg; channelId: string; canModerate?: boolean }) {
  const { authUid, deleteChannelPost, editChannelPost } = useStore();
  const mine = msg.uid === authUid;
  const canDelete = mine || !!canModerate;
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [editing, setEditing] = useState(false);
  const press = useLongPress(canDelete ? () => setMenuOpen(true) : undefined);
  const menuActions: MenuAction[] = [
    ...(mine ? [{ icon: "edit", label: "Editar", onClick: () => setEditing(true) }] : []),
    ...(canDelete ? [{ icon: "trash", label: "Eliminar", danger: true, onClick: () => setConfirmDel(true) }] : []),
  ];
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`} {...press}>
      {!mine && <span className="text-[10px] text-dim px-1">{msg.name || "Usuario"}</span>}
      <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-snug ${mine ? "text-white rounded-br-md" : "bg-surface2 rounded-bl-md"}`}
        style={mine ? { background: "linear-gradient(135deg, var(--accent), var(--accent2))" } : undefined}>
        {msg.kind === "image" && msg.media && (
          <MImg src={msg.media} alt={msg.text || "Foto"} className="rounded-xl max-h-72 object-cover mb-1.5" loading="lazy" />
        )}
        {msg.kind === "video" && msg.media && (
          <MVideo src={msg.media} controls className="rounded-xl max-h-72 mb-1.5" preload="metadata" />
        )}
        {msg.kind === "file" && msg.media && (
          <MFileLink href={msg.media} downloadName={msg.file?.name} className="block">
            <div className="flex items-center gap-2.5 bg-black/25 rounded-xl px-3 py-2.5 mb-1.5">
              <span className="w-9 h-9 rounded-xl bg-white/10 grid place-items-center shrink-0"><Icon name="file" size={18} /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold truncate max-w-[170px]">{msg.file?.name}</span>
                <span className="block text-[11px] opacity-70">{msg.file?.size}</span>
              </span>
              <Icon name="download" size={16} className="ml-auto shrink-0 opacity-80" />
            </div>
          </MFileLink>
        )}
        {msg.kind === "link" && msg.link ? (
          <>
            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
            <LinkPreviewCard meta={msg.link} compact />
          </>
        ) : (
          <p className="whitespace-pre-wrap break-words">{msg.text}</p>
        )}
        {msg.kind === "product" && (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold px-2.5 py-1 rounded-full bg-blue-600 text-white mt-1">
            <Icon name="cart" size={13} /> Producto en venta
          </span>
        )}
        <span className="block text-[10px] opacity-70 text-right mt-1">{timeAgo(msg.time)}<EditedTag edited={msg.edited} /></span>
      </div>

      {/* Acciones de la publicación: menú con editar y eliminar */}
      <ActionSheet open={menuOpen} onClose={() => setMenuOpen(false)} title={mine ? "Opciones de tu publicación" : "Opciones de la publicación"} actions={menuActions} />
      <ConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={async () => { await deleteChannelPost(channelId, msg.id, msg.media); setConfirmDel(false); }}
        label={mine
          ? (msg.text ? `tu publicación "${msg.text.slice(0, 40)}"` : "tu publicación y su archivo")
          : (msg.text ? `la publicación de ${msg.name || "este usuario"}` : "esta publicación y su archivo")}
      />
      <EditSheet
        open={editing}
        onClose={() => setEditing(false)}
        initial={msg.text}
        title="Editar publicación del canal"
        onSave={async (text) => { await editChannelPost(channelId, msg.id, text); }}
      />
    </div>
  );
}

// ============ Gestión del catálogo (dueño del canal) ============
function CatalogManager({ channelId, open, onClose }: { channelId: string; open: boolean; onClose: () => void }) {
  const { toast } = useStore();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<CatalogProduct | null>(null);
  const [confirmDel, setConfirmDel] = useState<CatalogProduct | null>(null);
  const [busyDel, setBusyDel] = useState(false);
  useEffect(() => { if (open) return subscribeProducts(channelId, setProducts); }, [channelId, open]);

  return (
    <Modal open={open} onClose={onClose} title="Catálogo del canal" width={440}>
      <div className="rounded-2xl bg-white/5 border border-line p-3 mb-3 text-[12px] text-dim">
        <p className="font-bold text-ink mb-1">Vende en tus directos</p>
        Marca la casilla <b>Promocionar en directo</b> de los productos que mostrarás durante la transmisión: aparecerán como banner con carrito azul, imagen, precio y botón de compra, con el estilo de ventas en directo de Hey U!. Hey U! recibe el pago y te liquida menos tu comisión de plataforma.
      </div>
      <button onClick={() => setAddOpen(true)} className="grad w-full text-white font-semibold rounded-2xl py-3 mb-3 flex items-center justify-center gap-2">
        <Icon name="plus" size={17} /> Agregar producto
      </button>
      {products.length === 0 && <p className="text-center text-xs text-dim py-6">Tu catálogo está vacío. Agrega tu primer producto con foto y precio.</p>}
      <div className="space-y-2">
        {products.map((p) => (
          <div key={p.id} className="rounded-2xl border border-line bg-surface2 p-3">
            <div className="flex items-center gap-3">
              {p.image
                ? <MImg src={p.image} alt={p.title} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                : <span className="w-12 h-12 rounded-xl bg-white/10 grid place-items-center shrink-0"><Icon name="bag" size={20} className="text-dim" /></span>}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{p.title}</p>
                <p className="text-[12px] font-bold" style={{ color: "#60a5fa" }}>{money(p.price)}</p>
                <p className="text-[11px] text-dim">{p.stock === -1 ? "Stock ilimitado" : `Stock: ${p.stock}`}{!p.active && " · Oculto"}</p>
              </div>
              <IconButton name="edit" size={15} onClick={() => setEditProduct(p)} label="Editar producto" />
              <IconButton name="trash" size={15} onClick={() => setConfirmDel(p)} label="Eliminar producto" className="text-rose-400" />
            </div>
            <label className="flex items-center gap-2.5 mt-2 pt-2 border-t border-line/60 cursor-pointer">
              <input type="checkbox" checked={!!p.promoteInLive} className="w-4 h-4 accent-[var(--accent)]"
                onChange={(e) => { void updateProductCloud(channelId, p.id, { promoteInLive: e.target.checked }); }} />
              <span className="text-[12px] font-medium">Promocionar en directo (banner de venta)</span>
              <span className="ml-auto w-8 h-8 rounded-full grid place-items-center" style={{ background: "#2563eb" }}><Icon name="cart" size={15} className="text-white" /></span>
            </label>
          </div>
        ))}
      </div>
      <ProductForm channelId={channelId} open={addOpen} onClose={() => setAddOpen(false)} />
      <ProductForm channelId={channelId} open={!!editProduct} product={editProduct ?? undefined} onClose={() => setEditProduct(null)} />
      <ConfirmSheet
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={async () => {
          if (!confirmDel) return;
          setBusyDel(true);
          try {
            await deleteProductCloud(channelId, confirmDel.id);
            if (confirmDel.image) { const { deleteMedia } = await import("./storage"); void deleteMedia(confirmDel.image); }
            toast("Producto eliminado");
          } catch { toast("No se pudo eliminar"); }
          setBusyDel(false);
          setConfirmDel(null);
        }}
        busy={busyDel}
        label={confirmDel ? `el producto "${confirmDel.title}"` : "este producto"}
      />
      <p className="text-[11px] text-dim mt-4">Comisión de plataforma según tu nivel: Nivel 1 (Nuevo) 40% · Nivel 2 (Bronce) 30% · Nivel 3 (Plata) 20% · Nivel 4 (Oro) 12% · Nivel 5 (Diamante) 5%. Consulta tu nivel en Ajustes → Ventas.</p>
    </Modal>
  );
}

// Formulario de producto con subida de foto real
function ProductForm({ channelId, open, onClose, product }: { channelId: string; open: boolean; onClose: () => void; product?: CatalogProduct }) {
  const { authUid, toast } = useStore();
  const [title, setTitle] = useState(product?.title ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [desc, setDesc] = useState(product?.desc ?? "");
  const [stock, setStock] = useState(product ? String(product.stock) : "-1");
  const [image, setImage] = useState(product?.image ?? "");
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(product?.title ?? ""); setPrice(product ? String(product.price) : "");
    setDesc(product?.desc ?? ""); setStock(product ? String(product.stock) : "-1"); setImage(product?.image ?? "");
  }, [open, product]);

  const pickImage = async (file: File) => {
    if (!authUid) return;
    setBusy(true);
    try {
      const res = await uploadMediaFile(authUid, file, () => {});
      setImage(res.url);
      toast("Foto del producto lista");
    } catch (e: any) { toast(e?.message ?? "No se pudo subir la imagen"); }
    setBusy(false);
  };

  const save = async () => {
    if (!title.trim() || !price || busy) return;
    setBusy(true);
    try {
      const data = {
        title: title.trim(), price: Math.round(parseFloat(price) * 100) / 100, desc: desc.trim(),
        stock: parseInt(stock, 10) || 0, image: image || undefined, active: true, promoteInLive: product?.promoteInLive ?? false,
      };
      if (product) await updateProductCloud(channelId, product.id, data);
      else {
        const cloud = await import("./cloud");
        await cloud.addProductCloud(channelId, data);
      }
      toast(product ? "Producto actualizado" : "Producto agregado al catálogo");
      onClose();
    } catch { toast("No se pudo guardar el producto"); }
    setBusy(false);
  };

  return (
    <Modal open={open} onClose={onClose} title={product ? "Editar producto" : "Nuevo producto"}>
      <div className="space-y-3">
        <button onClick={() => imgRef.current?.click()} className="w-full h-32 rounded-2xl border-2 border-dashed border-line grid place-items-center overflow-hidden relative">
          {image ? <MImg src={image} alt="Producto" className="w-full h-full object-cover" /> : (
            <span className="flex flex-col items-center gap-1.5 text-dim">
              <Icon name="camera" size={22} />
              <span className="text-xs font-semibold">Foto del producto</span>
            </span>
          )}
          {busy && <span className="absolute inset-0 bg-black/50 grid place-items-center text-xs text-white">Subiendo…</span>}
        </button>
        <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickImage(f); }} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nombre del producto"
          className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />
        <div className="flex gap-2">
          <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="Precio MXN"
            className="flex-1 bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />
          <input value={stock} onChange={(e) => setStock(e.target.value.replace(/[^0-9-]/g, ""))} inputMode="numeric" placeholder="Stock (-1 = ilim.)"
            className="w-28 bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />
        </div>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="Descripción (opcional)"
          className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm resize-none" />
        <PrimaryButton onClick={() => void save()} disabled={!title.trim() || !price || busy} className="w-full">
          {busy ? "Guardando…" : product ? "Guardar cambios" : "Agregar al catálogo"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}

// ============ Tienda para seguidores (comprar del catálogo) ============
function CatalogShop({ channelId, open, onClose }: { channelId: string; open: boolean; onClose: () => void }) {
  const { s, toast } = useStore();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  useEffect(() => { if (open) return subscribeProducts(channelId, (list) => setProducts(list.filter((p) => p.active))); }, [channelId, open]);

  const buy = async (p: CatalogProduct) => {
    if (p.stock === 0) { toast("Producto agotado"); return; }
    setBusyId(p.id);
    try {
      await buyProduct(channelId, p);
      toast("Pedido creado: revisa tu chat con Hey U! Oficial para pagar");
    } catch (e: any) { toast(e?.message ?? "No se pudo crear el pedido"); }
    setBusyId(null);
  };

  return (
    <Modal open={open} onClose={onClose} title="Catálogo de venta" width={440}>
      <p className="text-[12px] text-dim mb-3">Compra segura por Hey U! Shop: la plataforma recibe tu pago, protege tu dinero y le avisa al vendedor. Los detalles de pago llegan a tu chat con <b>Hey U! Oficial</b>.</p>
      {products.length === 0 && <p className="text-center text-xs text-dim py-6">Este canal todavía no tiene productos activos.</p>}
      <div className="space-y-2.5">
        {products.map((p) => (
          <div key={p.id} className="rounded-2xl border border-line bg-surface2 p-3 flex items-center gap-3">
            {p.image
              ? <MImg src={p.image} alt={p.title} className="w-14 h-14 rounded-xl object-cover shrink-0" />
              : <span className="w-14 h-14 rounded-xl bg-white/10 grid place-items-center shrink-0"><Icon name="bag" size={22} className="text-dim" /></span>}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{p.title}</p>
              {p.desc && <p className="text-[11px] text-dim line-clamp-2">{p.desc}</p>}
              <p className="text-[13px] font-bold" style={{ color: "#60a5fa" }}>{money(p.price)} <span className="text-[10px] text-dim font-medium">MXN</span></p>
            </div>
            <button onClick={() => void buy(p)} disabled={busyId === p.id || p.stock === 0}
              className="text-[12px] font-bold text-white px-3.5 py-2 rounded-full shrink-0 flex items-center gap-1.5 disabled:opacity-40" style={{ background: "#2563eb" }}>
              <Icon name="cart" size={14} /> {p.stock === 0 ? "Agotado" : busyId === p.id ? "…" : "Comprar"}
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ============ Iniciar directo (con productos a promocionar) ============
function StartLiveSheet({ channelId, open, onClose, onStart }: { channelId: string; open: boolean; onClose: () => void; onStart: () => void }) {
  const { s, authUid, toast } = useStore();
  const [title, setTitle] = useState("");
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) return subscribeProducts(channelId, setProducts); }, [channelId, open]);

  const promoted = products.filter((p) => p.promoteInLive && p.active);

  const start = async () => {
    if (!authUid || busy) return;
    setBusy(true);
    try {
      await startLiveCloud(channelId, authUid, s.me.name || "Usuario", title.trim() || "Directo de Hey U!", promoted[0]?.id);
      toast("Directo iniciado");
      onStart();
    } catch { toast("No se pudo iniciar el directo; revisa tu conexión"); }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Iniciar directo">
      <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-3 mb-3 text-[12px] text-ink/85">
        Transmitirás con tu cámara y micrófono. Tus seguidores verán el banner de los productos marcados con <b>Promocionar en directo</b>.
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título del directo (ej. ¡Nueva colección!)"
        className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm mb-3" />
      <p className="text-xs font-bold text-dim uppercase tracking-wide mb-2">Productos a promocionar ({promoted.length})</p>
      {promoted.length === 0 && (
        <p className="text-[12px] text-dim mb-3">No hay productos marcados. Activa la casilla «Promocionar en directo» en tu Catálogo.</p>
      )}
      <div className="space-y-2 mb-4">
        {promoted.map((p) => (
          <div key={p.id} className="flex items-center gap-2.5 rounded-xl bg-surface2 border border-line px-3 py-2">
            <span className="w-7 h-7 rounded-full grid place-items-center text-white shrink-0" style={{ background: "#2563eb" }}><Icon name="cart" size={13} /></span>
            {p.image && <MImg src={p.image} alt="" className="w-8 h-8 rounded-lg object-cover" />}
            <span className="text-[13px] font-semibold truncate flex-1">{p.title}</span>
            <span className="text-[12px] font-bold" style={{ color: "#60a5fa" }}>{money(p.price)}</span>
          </div>
        ))}
      </div>
      <button onClick={() => void start()} disabled={busy} className="w-full rounded-2xl py-3.5 font-bold text-white flex items-center justify-center gap-2 disabled:opacity-40" style={{ background: "#dc2626" }}>
        <Icon name="radio" size={18} /> {busy ? "Conectando…" : "Estoy en vivo"}
      </button>
    </Sheet>
  );
}
