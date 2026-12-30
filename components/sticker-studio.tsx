// ============================================================
// CREADOR DE STICKERS Y EMOJIS PROPIOS + TIENDA DE PACKS
// Cada usuario crea sus packs con stickers de emoji, de imagen
// o de texto y puede venderlos en la tienda de Hey U! con un
// precio entre $1.50 y $2.50 MXN (o regalarlos gratis).
// Todo se guarda en Firestore (plan gratuito, sin Storage).
// ============================================================
"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { IconButton, Modal } from "./ui";
import { ConfirmSheet } from "./actions";
import { MImg } from "./media-view";
import { uploadMediaFile } from "./storage";
import { money } from "./commerce";
import {
  saveStickerPack, deleteStickerPack, subscribeStickerPacks,
  subscribeMyStickerPurchases, subscribeStickerSales,
  purchaseStickerPack, confirmStickerPurchase, cancelStickerPurchase,
  STICKER_PRICE_MIN, STICKER_PRICE_MAX,
  type StickerPackDoc, type StickerPurchaseDoc,
} from "./cloud";

type PackItem = StickerPackDoc["items"][number];
export type { PackItem };

const PRICE_CHOICES = [0, 1.5, 2, 2.5];

const TEXT_BGS: [string, string][] = [
  ["#8b5cf6", "#ec4899"],
  ["#22d3ee", "#8b5cf6"],
  ["#f97316", "#ec4899"],
  ["#22c55e", "#0ea5e9"],
  ["#f43f5e", "#f97316"],
  ["#0f172a", "#334155"],
];

const QUICK_EMOJIS = ["😀", "😂", "🥲", "😍", "🤯", "😎", "🥳", "😜", "🤗", "🤔", "😴", "🥺", "😢", "😡", "👍", "👏", "🙌", "💪", "🫶", "🙏", "🔥", "✨", "⭐", "🎉", "🎂", "🍕", "☕", "🎵", "⚽", "❤️", "💔", "💕", "😭", "🤩", "🤝", "🍿", "🚀", "👻", "🤠", "🫠"];

// ---------- Generador de sticker de texto (canvas → PNG) ----------
function makeTextStickerBlob(text: string, bg: [string, string]): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const S = 480;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");
    if (!ctx) { reject(new Error("canvas")); return; }
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, bg[0]);
    g.addColorStop(1, bg[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(12, 12, S - 24, S - 24, 72);
    else ctx.rect(12, 12, S - 24, S - 24);
    ctx.fill();
    // Texto centrado con salto de línea automático
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (test.length > 12 && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const size = lines.length > 3 ? 62 : lines.length > 2 ? 74 : 86;
    ctx.font = `900 ${size}px system-ui, -apple-system, sans-serif`;
    const startY = S / 2 - ((lines.length - 1) * size * 1.05) / 2;
    lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, S / 2, startY + i * size * 1.05));
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png", 0.9);
  });
}

// ---------- Mini-vista de un sticker ----------
export function StickerThumb({ item, size = 56 }: { item: PackItem; size?: number }) {
  if (item.kind === "image" && item.media) {
    return <MImg src={item.media} alt={item.label ?? "Sticker"} className="rounded-xl object-contain" style={{ width: size, height: size }} />;
  }
  if (item.kind === "text") {
    const [c1, c2] = (item.bg ?? "#8b5cf6,#ec4899").split(",");
    return (
      <span
        className="rounded-xl grid place-items-center text-white text-center leading-tight px-1"
        style={{ width: size, height: size, background: `linear-gradient(135deg, ${c1 ?? "#8b5cf6"}, ${c2 ?? c1 ?? "#ec4899"})`, fontSize: size * 0.17, fontWeight: 800, overflow: "hidden" }}
      >
        {item.label}
      </span>
    );
  }
  return <span className="grid place-items-center leading-none" style={{ width: size, height: size, fontSize: size * 0.62 }}>{item.emoji}</span>;
}

// ============================================================
// ESTUDIO: crear, editar, publicar y vender tus packs
// ============================================================
export function StickerStudio({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { authUid, s, toast, actAs } = useStore();
  const [packs, setPacks] = useState<StickerPackDoc[]>([]);
  const [sales, setSales] = useState<StickerPurchaseDoc[]>([]);
  const [editing, setEditing] = useState<StickerPackDoc | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDel, setConfirmDel] = useState<StickerPackDoc | null>(null);
  const [busyDel, setBusyDel] = useState(false);
  // Actuando como usuario de promoción, los packs salen a SU nombre
  const myUid = actAs?.uid ?? authUid;
  const myName = actAs?.name ?? (s?.me?.name ?? "");

  useEffect(() => {
    if (!open || !authUid) return;
    const u1 = subscribeStickerPacks(setPacks);
    const u2 = subscribeStickerSales(authUid, setSales);
    return () => { u1(); u2(); };
  }, [open, authUid]);

  if (!open) return null;
  const mine = packs.filter((p) => p.ownerId === myUid);
  const pendingSales = sales.filter((x) => x.status === "pendiente_pago");
  const earned = sales.filter((x) => x.status === "pagado").reduce((a, x) => a + (x.price || 0), 0);

  const doDelete = async () => {
    if (!confirmDel) return;
    setBusyDel(true);
    try {
      const mediaUrls = confirmDel.items.filter((i) => i.kind === "image" && i.media).map((i) => i.media!);
      await deleteStickerPack(confirmDel.id, mediaUrls);
      toast("Pack eliminado");
    } catch { toast("No se pudo eliminar el pack"); }
    setBusyDel(false);
    setConfirmDel(null);
  };

  return (
    <div className="fixed inset-0 z-[115] bg-[var(--bg)] flex flex-col">
      <div className="glass border-b border-line flex items-center gap-1 px-2 py-3 z-10" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}>
        <IconButton name="left" onClick={onClose} label="Volver" />
        <h2 className="font-bold text-base flex-1">Mis stickers</h2>
        <button onClick={() => setCreating(true)} className="grad text-white text-xs font-bold px-3.5 py-2 rounded-full flex items-center gap-1.5">
          <Icon name="plus" size={14} stroke={2.6} /> Nuevo pack
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-24">
        {/* Ventas de packs (confirmar pagos) */}
        {pendingSales.length > 0 && (
          <div className="mt-3 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-3.5">
            <p className="text-sm font-bold text-amber-300 mb-2">Compras por confirmar ({pendingSales.length})</p>
            {pendingSales.map((sale) => (
              <div key={sale.id} className="flex items-center gap-2.5 py-2 border-t border-white/5 first:border-0">
                <span className="w-9 h-9 rounded-full bg-white/10 grid place-items-center text-white shrink-0"><Icon name="bag" size={16} /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate">{sale.packName}</p>
                  <p className="text-[11px] text-dim truncate">{sale.buyerName || "Comprador"} · {money(sale.price)} MXN</p>
                </div>
                <button onClick={() => { void confirmStickerPurchase(sale); toast("Pago confirmado: pack desbloqueado"); }}
                  className="text-[11px] font-bold px-3 py-1.5 rounded-full text-white shrink-0" style={{ background: "var(--accent)" }}>
                  Pago recibido
                </button>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs font-bold text-dim uppercase tracking-wide mt-4 mb-2">Tus packs ({mine.length})</p>
        {mine.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface p-5 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-white/5 grid place-items-center mb-2"><Icon name="smile" size={24} className="text-dim" /></div>
            <p className="font-semibold text-sm">Crea tu primer pack</p>
            <p className="text-xs text-dim mt-1 mb-3">Combina emojis, imágenes y stickers de texto. Publícalos gratis o véndelos de $1.50 a $2.50 MXN.</p>
            <button onClick={() => setCreating(true)} className="grad text-white font-bold rounded-2xl px-5 py-2.5 text-sm">Crear pack</button>
          </div>
        )}
        <div className="space-y-2.5">
          {mine.map((p) => (
            <PackAdminCard key={p.id} pack={p} onEdit={() => setEditing(p)} onDelete={() => setConfirmDel(p)} />
          ))}
        </div>

        {sales.length > 0 && (
          <p className="text-[12px] text-dim mt-4 px-1">
            Total ganado con packs: <b className="text-ink">{money(earned)} MXN</b> · los pagos los recibe la cuenta oficial de Hey U! y se te transfieren con tu liquidación.
          </p>
        )}
        <p className="text-[11px] text-dim mt-2 px-1">Precio libre entre {money(STICKER_PRICE_MIN)} y {money(STICKER_PRICE_MAX)} MXN, o gratis para tus amigos.</p>
      </div>

      {(creating || editing) && (
        <PackEditor
          pack={editing}
          myName={myName || ""} ownerUid={myUid || ""}
          onClose={() => { setCreating(false); setEditing(null); }}
        />
      )}

      <ConfirmSheet open={!!confirmDel} onClose={() => setConfirmDel(null)} onConfirm={() => void doDelete()} busy={busyDel} label={`el pack "${confirmDel?.name ?? ""}"`} />
    </div>
  );
}

function PackAdminCard({ pack, onEdit, onDelete }: { pack: StickerPackDoc; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-3.5">
      <div className="flex items-center gap-3">
        <div className="flex -space-x-1.5 shrink-0">
          {pack.items.slice(0, 4).map((it) => <StickerThumb key={it.id} item={it} size={34} />)}
          {pack.items.length === 0 && <span className="w-[34px] h-[34px] rounded-xl bg-white/5 grid place-items-center text-dim"><Icon name="smile" size={16} /></span>}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">{pack.name}</p>
          <p className="text-[11px] text-dim">
            {pack.items.length} sticker{pack.items.length === 1 ? "" : "s"} · {pack.price === 0 ? "Gratis" : money(pack.price)} · {pack.sales} venta{pack.sales === 1 ? "" : "s"}
            {pack.published ? " · En la tienda" : " · Privado"}
          </p>
        </div>
        <IconButton name="edit" size={16} onClick={onEdit} label="Editar pack" />
        <IconButton name="trash" size={16} onClick={onDelete} label="Eliminar pack" className="text-rose-400" />
      </div>
    </div>
  );
}

// ============================================================
// Editor de pack (crear o editar)
// ============================================================
function PackEditor({ pack, myName, ownerUid, onClose }: { pack: StickerPackDoc | null; myName: string; ownerUid: string; onClose: () => void }) {
  const { authUid, toast } = useStore();
  const [name, setName] = useState(pack?.name ?? "");
  const [price, setPrice] = useState(pack?.price ?? 0);
  const [customPrice, setCustomPrice] = useState("");
  const [published, setPublished] = useState(pack?.published ?? false);
  const [items, setItems] = useState<PackItem[]>(pack?.items ?? []);
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLInputElement | null>(null);
  const [emojiMode, setEmojiMode] = useState(false);
  const [emojiVal, setEmojiVal] = useState("");
  const [textMode, setTextMode] = useState(false);
  const [textVal, setTextVal] = useState("");
  const [textBg, setTextBg] = useState(0);

  const addItem = (item: PackItem) => {
    if (items.length >= 30) { toast("Máximo 30 stickers por pack"); return; }
    setItems((v) => [...v, item]);
  };

  const pickImage = async (file: File) => {
    if (!authUid || !file.type.startsWith("image")) return;
    setBusy(true);
    try {
      const res = await uploadMediaFile(authUid, file, () => {});
      addItem({ id: Math.random().toString(36).slice(2, 9), kind: "image", media: res.url, label: file.name.slice(0, 24) });
      toast("Sticker agregado");
    } catch (e: any) { toast(e?.message ?? "No se pudo subir la imagen"); }
    setBusy(false);
  };

  const addEmoji = () => {
    const v = (emojiVal ?? "").trim().slice(0, 8);
    if (!v) return;
    addItem({ id: Math.random().toString(36).slice(2, 9), kind: "emoji", emoji: v, label: "Emoji" });
    setEmojiVal("");
    setEmojiMode(false);
    toast("Sticker de emoji agregado");
  };

  const addTextSticker = async () => {
    const v = textVal.trim();
    if (!v) return;
    setBusy(true);
    try {
      const blob = await makeTextStickerBlob(v.slice(0, 40), TEXT_BGS[textBg]);
      if (!authUid) throw new Error("No hay sesión");
      const res = await uploadMediaFile(authUid, new File([blob], "sticker.png", { type: "image/png" }), () => {});
      addItem({ id: Math.random().toString(36).slice(2, 9), kind: "text", media: res.url, label: v.slice(0, 24), bg: TEXT_BGS[textBg].join(",") });
      setTextVal("");
      setTextMode(false);
      toast("Sticker de texto agregado");
    } catch (e: any) { toast(e?.message ?? "No se pudo crear el sticker"); }
    setBusy(false);
  };

  const save = async (publish?: boolean) => {
    if (!authUid) { toast("Inicia sesión para crear packs"); return; }
    if (!name.trim()) { toast("Ponle nombre a tu pack"); return; }
    if (items.length === 0) { toast("Agrega al menos 1 sticker"); return; }
    const usePrice = customPrice ? Math.round(parseFloat(customPrice) * 100) / 100 : price;
    if (usePrice !== 0 && (usePrice < STICKER_PRICE_MIN || usePrice > STICKER_PRICE_MAX)) {
      toast(`El precio debe ser entre ${money(STICKER_PRICE_MIN)} y ${money(STICKER_PRICE_MAX)} MXN`);
      return;
    }
    setBusy(true);
    try {
      await saveStickerPack({
        ownerId: ownerUid,
        ownerName: myName || "Usuario",
        name: name.trim(),
        items,
        price: usePrice,
        published: publish ?? published,
      }, pack?.id);
      toast(pack ? "Pack actualizado" : publish ? "Pack publicado en la tienda" : "Pack guardado");
      onClose();
    } catch (e: any) {
      toast(e?.message ?? "No se pudo guardar el pack");
    }
    setBusy(false);
  };

  return (
    <Modal open onClose={onClose} title={pack ? "Editar pack" : "Nuevo pack de stickers"} width={430}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del pack (ej. Mis memes)"
        className="w-full bg-surface2 border border-line rounded-2xl px-4 py-3 outline-none text-sm" />

      {/* Precio */}
      <p className="text-xs font-bold text-dim uppercase tracking-wide mt-4 mb-2">Precio por usar el pack</p>
      <div className="flex gap-2 flex-wrap">
        {PRICE_CHOICES.map((p) => (
          <button key={p} onClick={() => { setPrice(p); setCustomPrice(""); }}
            className={`text-[13px] font-bold px-3.5 py-2 rounded-full border transition ${!customPrice && price === p ? "text-white border-transparent" : "text-dim border-line bg-surface2"}`}
            style={!customPrice && price === p ? { background: "var(--accent)" } : undefined}>
            {p === 0 ? "Gratis" : money(p)}
          </button>
        ))}
        <input value={customPrice} onChange={(e) => setCustomPrice(e.target.value.replace(/[^0-9.]/g, ""))}
          inputMode="decimal" placeholder="Otro $" className="w-24 bg-surface2 border border-line rounded-full px-3.5 py-2 outline-none text-[13px]" />
      </div>
      <p className="text-[11px] text-dim mt-1.5">Mínimo {money(STICKER_PRICE_MIN)} · máximo {money(STICKER_PRICE_MAX)} MXN. Tus ganancias se liquidan con tu cuenta de vendedor.</p>

      {/* Stickers del pack */}
      <p className="text-xs font-bold text-dim uppercase tracking-wide mt-4 mb-2">Stickers ({items.length}/30)</p>
      <div className="grid grid-cols-5 gap-2">
        {items.map((it) => (
          <div key={it.id} className="relative rounded-xl bg-white/5 border border-line p-1">
            <StickerThumb item={it} size={54} />
            <button
              onClick={() => setItems((v) => v.filter((x) => x.id !== it.id))}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white grid place-items-center shadow"
              aria-label="Quitar sticker">
              <Icon name="x" size={11} stroke={3} />
            </button>
          </div>
        ))}
        {items.length === 0 && <p className="col-span-5 text-xs text-dim py-2">Tu pack está vacío. Agrega stickers con los botones de abajo.</p>}
      </div>

      {/* Agregar stickers */}
      <div className="grid grid-cols-3 gap-2 mt-3">
        <button onClick={() => { setEmojiMode(true); setTextMode(false); }} className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-surface2 border border-line active:scale-95 transition">
          <Icon name="smile" size={20} className="text-dim" /><span className="text-[11px] font-semibold">Emoji</span>
        </button>
        <button onClick={() => imgRef.current?.click()} className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-surface2 border border-line active:scale-95 transition">
          <Icon name="image" size={20} className="text-dim" /><span className="text-[11px] font-semibold">Imagen</span>
        </button>
        <button onClick={() => { setTextMode(true); setEmojiMode(false); }} className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-surface2 border border-line active:scale-95 transition">
          <Icon name="edit" size={20} className="text-dim" /><span className="text-[11px] font-semibold">Texto</span>
        </button>
        <input ref={imgRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pickImage(f); }} />
      </div>

      {emojiMode && (
        <div className="rounded-2xl border border-line bg-surface2 p-3 mt-3">
          <div className="flex items-center gap-2">
            <input value={emojiVal} onChange={(e) => setEmojiVal(e.target.value)} placeholder="Pega o escribe un emoji"
              className="flex-1 bg-surface border border-line rounded-2xl px-3.5 py-2.5 outline-none text-sm" />
            <button onClick={addEmoji} disabled={!emojiVal.trim()} className="grad text-white text-xs font-bold px-3.5 py-2.5 rounded-2xl disabled:opacity-40">Agregar</button>
          </div>
          <div className="flex flex-wrap gap-1 mt-2">
            {QUICK_EMOJIS.map((e) => (
              <button key={e} onClick={() => setEmojiVal((v) => (v + e).slice(0, 8))} className="w-8 h-8 rounded-full text-lg hover:bg-white/10 active:scale-90 transition">{e}</button>
            ))}
          </div>
        </div>
      )}

      {textMode && (
        <div className="rounded-2xl border border-line bg-surface2 p-3 mt-3">
          <div className="flex items-center gap-2">
            <input value={textVal} onChange={(e) => setTextVal(e.target.value)} placeholder="Texto del sticker (ej. ¡Buen día!)"
              className="flex-1 bg-surface border border-line rounded-2xl px-3.5 py-2.5 outline-none text-sm" />
            <button onClick={() => void addTextSticker()} disabled={!textVal.trim() || busy} className="grad text-white text-xs font-bold px-3.5 py-2.5 rounded-2xl disabled:opacity-40">Crear</button>
          </div>
          <div className="flex gap-2 mt-2">
            {TEXT_BGS.map((bg, i) => (
              <button key={i} onClick={() => setTextBg(i)}
                className={`w-8 h-8 rounded-full border-2 ${i === textBg ? "border-white scale-110" : "border-white/25"}`}
                style={{ background: `linear-gradient(135deg, ${bg[0]}, ${bg[1]})` }} aria-label={`Fondo ${i + 1}`} />
            ))}
          </div>
        </div>
      )}

      {/* Publicar */}
      <label className="flex items-center gap-3 mt-4 p-3.5 rounded-2xl bg-surface2 border border-line cursor-pointer">
        <input type="checkbox" checked={published} className="w-4 h-4 accent-[var(--accent)]" onChange={(e) => setPublished(e.target.checked)} />
        <span className="flex-1">
          <span className="block text-sm font-semibold">Publicar en la tienda</span>
          <span className="block text-[11px] text-dim">Todos podrán comprarlo al precio elegido</span>
        </span>
        <Icon name="store" size={18} className="text-dim" />
      </label>

      <button onClick={() => void save()} disabled={busy || !name.trim() || items.length === 0}
        className="grad w-full text-white font-bold rounded-2xl py-3.5 mt-4 disabled:opacity-40">
        {busy ? "Guardando…" : pack ? "Guardar cambios" : "Guardar pack"}
      </button>
      <button onClick={() => void save(true)} disabled={busy || !name.trim() || items.length === 0}
        className="w-full text-xs font-bold rounded-2xl py-2.5 mt-2 text-dim hover:bg-white/5">
        Guardar y publicar en la tienda
      </button>
    </Modal>
  );
}

// ============================================================
// TIENDA de packs (pestaña en el chat y en el estudio)
// ============================================================
export function StickerStore({ compact }: { compact?: boolean }) {
  const { authUid, s, toast } = useStore();
  const [packs, setPacks] = useState<StickerPackDoc[]>([]);
  const [purchases, setPurchases] = useState<StickerPurchaseDoc[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!authUid) return;
    const u1 = subscribeStickerPacks(setPacks);
    const u2 = subscribeMyStickerPurchases(authUid, setPurchases);
    return () => { u1(); u2(); };
  }, [authUid]);

  const ownedIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of purchases) if (p.status === "pagado") set.add(p.packId);
    return set;
  }, [purchases]);

  const store = packs.filter((p) => p.published && p.ownerId !== authUid);

  const buy = async (pack: StickerPackDoc) => {
    if (!authUid) { toast("Inicia sesión para comprar packs"); return; }
    setBusyId(pack.id);
    try {
      const res = await purchaseStickerPack(pack, authUid, s?.me?.name);
      if (res.status === "pagado") toast(`Pack "${pack.name}" agregado a tus stickers`);
      else toast("Compra registrada: revisa los datos de pago en tu chat con Hey U! Oficial");
    } catch (e: any) {
      toast(e?.message ?? "No se pudo completar la compra");
    }
    setBusyId(null);
  };

  if (store.length === 0) {
    return (
      <div className="text-center py-6 px-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 grid place-items-center mb-2"><Icon name="store" size={22} className="text-dim" /></div>
        <p className="text-xs text-dim">La tienda está esperando sus primeros packs. Tú puedes ser el primero: crea el tuyo desde "Mis stickers".</p>
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      {store.map((p) => {
        const owned = ownedIds.has(p.id);
        return (
          <div key={p.id} className="rounded-2xl border border-line bg-surface2 p-2.5">
            <div className="flex items-center gap-2 mb-2">
              <div className="flex -space-x-1.5">
                {p.items.slice(0, 3).map((it) => <StickerThumb key={it.id} item={it} size={30} />)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold truncate">{p.name}</p>
                <p className="text-[10.5px] text-dim truncate">por {p.ownerName || "Usuario"} · {p.items.length} stickers</p>
              </div>
              {owned ? (
                <span className="text-[11px] font-bold px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center gap-1">
                  <Icon name="check" size={12} stroke={3} /> Tuyo
                </span>
              ) : (
                <button onClick={() => void buy(p)} disabled={busyId === p.id}
                  className="text-[12px] font-bold px-3.5 py-2 rounded-full text-white shrink-0 disabled:opacity-40 flex items-center gap-1.5"
                  style={{ background: p.price === 0 ? "#22c55e" : "var(--accent)" }}>
                  {p.price === 0 ? "Gratis" : money(p.price)} <Icon name="plus" size={12} stroke={3} />
                </button>
              )}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {p.items.slice(0, 12).map((it) => (
                <div key={it.id} className="rounded-lg bg-white/5 border border-line/60 p-0.5 grid place-items-center aspect-square">
                  <StickerThumb item={it} size={38} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================
// MIS PACKS: grid de stickers listos para enviar en el chat
// ============================================================
export function MyStickersGrid({ onSend, onCreate }: { onSend: (item: PackItem) => void; onCreate?: () => void }) {
  const { authUid } = useStore();
  const [packs, setPacks] = useState<StickerPackDoc[]>([]);
  const [purchases, setPurchases] = useState<StickerPurchaseDoc[]>([]);

  useEffect(() => {
    if (!authUid) return;
    const u1 = subscribeStickerPacks(setPacks);
    const u2 = subscribeMyStickerPurchases(authUid, setPurchases);
    return () => { u1(); u2(); };
  }, [authUid]);

  const ownedIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of purchases) if (p.status === "pagado") set.add(p.packId);
    return set;
  }, [purchases]);

  const usable = packs.filter((p) => p.ownerId === authUid || ownedIds.has(p.id));

  if (usable.length === 0) {
    return (
      <div className="text-center py-5 px-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-white/5 grid place-items-center mb-2"><Icon name="smile" size={22} className="text-dim" /></div>
        <p className="text-xs text-dim mb-3">Aún no tienes packs propios o comprados. Crea el tuyo con tus emojis, fotos y texto.</p>
        {onCreate && (
          <button onClick={onCreate} className="grad text-white text-xs font-bold px-4 py-2.5 rounded-full inline-flex items-center gap-1.5">
            <Icon name="plus" size={13} stroke={2.6} /> Crear mis stickers
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {usable.map((p) => (
        <div key={p.id}>
          <p className="text-[10px] font-bold text-dim uppercase tracking-wide mb-1 px-0.5 truncate">
            {p.name} {p.ownerId === authUid ? "· tuyo" : ""}
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {p.items.map((it) => (
              <button key={it.id} onClick={() => onSend(it)} title={it.label}
                className="rounded-xl bg-white/5 hover:bg-white/10 active:scale-90 transition p-1 aspect-square grid place-items-center">
                <StickerThumb item={it} size={44} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
