// ============================================================
// PANEL DE ADMINISTRADOR DE HEY U!
// Solo para heyu.redsocial@gmail.com (dueño de la red).
// Resumen (50/50) · Usuarios + promoción · Muestras · Publicidad · Moderación con avisos
// ============================================================
"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useStore, type ActAs } from "./store";
import { Icon } from "./icons";
import { Avatar } from "./ui";
import { GRADS } from "./data";
import type { ID } from "./types";
import {
  adminStats, subscribeAllUsers, adminDeleteUserDoc, adminGiveCoins, type AdminUserRow, type AdminStats,
  subscribeGiftCatalog, adminSetGift, adminDeleteGift, type GiftItem,
  subscribeMusic, adminAddMusic, adminDeleteMusic, type MusicTrack,
  subscribeAds, adminSetAd, adminDeleteAd, type AdDoc, AD_PLACEMENTS, adsFor,
  subscribeWithdrawals, adminProcessWithdrawal, type WithdrawalDoc,
  subscribeStickerDrafts, adminSetDraftStatus, type StickerDraft,
  subscribeGoldPurchases, type GoldPurchaseDoc,
  isEmailAdmin,
  adminSetShaamConfig, subscribeShaamConfig, shaamStatsAdmin, adminSetShaamAccess, adminResetShaamFree,
  SHAM_FREE_USES, SHAM_COST_COINS, type ShaamConfig,
  adminBanUser, subscribeAllPostsAdmin, type AdminPostRow,
  adminCreatePromoUser, adminDeleteUserContent, subscribePromoUsers,
  subscribeMuestrasOn, adminSetMuestrasOn,
  adminRemovePublicacion, subscribeAllStoriesAdmin, fetchChannelMessagesAdmin,
  subscribeVerificaciones, adminRestoreRevision, adminKeepDeleted, MOTIVO_BASE,
  type AdminStoryRow, type AdminChannelMsgRow, type RevisionDoc,
  subscribeMonetization, adminSetMonetization, type MonetizationConfig,
  diagRun, type DiagRow,
} from "./cloud";
import { coinsToUsd } from "./gifts";
import { GIFT_ANIMATIONS, autoAnimFor, GiftFx } from "./gift-animations";

type Section = "resumen" | "usuarios" | "shaam" | "moderacion" | "muestras" | "monetizacion" | "monedas" | "regalos" | "musica" | "publicidad" | "retiros" | "ia" | "diagnostico";

const TITLES: Record<Section, string> = {
  resumen: "Resumen de la red",
  usuarios: "Usuarios",
  shaam: "ShaamView",
  moderacion: "Moderación",
  muestras: "Muestras",
  monetizacion: "Monetización",
  monedas: "Compras de Gold Coins",
  regalos: "Stickers de regalos",
  musica: "Música de la app",
  publicidad: "Publicidad",
  retiros: "Retiros de creadores",
  ia: "Stickers con IA (borradores)",
  diagnostico: "Diagnóstico",
};

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const { s, toast } = useStore();
  const [section, setSection] = useState<Section>("resumen");
  const isAdmin = isEmailAdmin(s.email);
  if (!isAdmin) return null;

  const close = onClose;
  return (
    <div className="fixed inset-0 z-[110] bg-[var(--bg)] flex flex-col">
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={close} className="p-2 rounded-full hover:bg-white/10"><Icon name="x" size={20} /></button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold truncate">Panel de administrador</h1>
          <p className="text-[11px] text-dim truncate">{s.email} · dueño de Hey U!</p>
        </div>
        {section !== "resumen" && (
          <button onClick={() => setSection("resumen")} className="text-xs font-bold text-dim hover:text-ink px-3 py-2 rounded-full hover:bg-white/10">Inicio</button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[640px] w-full mx-auto p-4">
          <div className="flex gap-2 overflow-x-auto pb-3 -mt-1">
            {(Object.keys(TITLES) as Section[]).map((k) => (
              <button key={k} onClick={() => setSection(k)}
                className={`whitespace-nowrap text-xs font-bold px-3.5 py-2 rounded-full border transition ${section === k ? "grad text-white border-transparent" : "border-line text-dim hover:bg-white/5"}`}>
                {TITLES[k]}
              </button>
            ))}
          </div>

          {section === "resumen" && <Resumen onGo={setSection} />}
          {section === "usuarios" && <Usuarios toast={toast} />}
          {section === "shaam" && <ShaamAdmin toast={toast} />}
          {section === "moderacion" && <Moderacion toast={toast} />}
          {section === "muestras" && <MuestrasAdmin toast={toast} />}
          {section === "monetizacion" && <Monetizacion toast={toast} />}
          {section === "monedas" && <Compras toast={toast} />}
          {section === "regalos" && <Regalos toast={toast} />}
          {section === "musica" && <Musica toast={toast} />}
          {section === "publicidad" && <Publicidad toast={toast} />}
          {section === "retiros" && <Retiros toast={toast} />}
          {section === "ia" && <Borradores toast={toast} />}
          {section === "diagnostico" && <Diagnostico toast={toast} />}
        </div>
      </div>
    </div>
  );
}

// ============ Resumen ============
function Resumen({ onGo }: { onGo: (s: Section) => void }) {
  const [st, setSt] = useState<AdminStats | null>(null);
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  useEffect(() => { adminStats().then(setSt).catch(() => setSt(null)); }, []);
  useEffect(() => subscribeAllUsers(setRows), []);
  // Contabilidad 50/50: lo que quedó en manos de los creadores vs Hey U!
  const creatorsCoins = rows.reduce((a, r) => a + (r.giftsReceivedCoins ?? 0), 0);
  const platformCoins = rows.reduce((a, r) => a + (r.platformShareCoins ?? 0), 0);
  const cards: { label: string; value?: number; go?: Section }[] = [
    { label: "Usuarios", value: st?.users, go: "usuarios" },
    { label: "Publicaciones", value: st?.posts },
    { label: "Wyless", value: st?.chats },
    { label: "Zyless", value: st?.channels },
    { label: "Pedidos Shop", value: st?.orders },
    { label: "Regalos enviados", value: st?.gifts },
    { label: "Retiros pendientes", value: undefined, go: "retiros" },
    { label: "Anuncios activos", value: st?.ads, go: "publicidad" },
    { label: "Pistas de música", value: st?.music, go: "musica" },
    { label: "Borradores IA", value: st?.drafts, go: "ia" },
    { label: "Monetización", value: undefined, go: "monetizacion" },
    { label: "Chequeo de la app", value: undefined, go: "diagnostico" },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {cards.map((c) => (
          <button key={c.label} onClick={() => c.go && onGo(c.go)}
            className="rounded-3xl border border-line bg-surface p-4 text-left hover:bg-white/5 transition">
            <p className="text-[11px] text-dim">{c.label}</p>
            <p className="text-2xl font-extrabold mt-1">{c.value ?? "—"}</p>
          </button>
        ))}
      </div>
      {/* Dinero del 50/50 de los directos */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Dinero de los directos (50/50)</p>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3">
            <p className="text-[11px] text-dim">Ganancia de Hey U! (50%)</p>
            <p className="text-2xl font-extrabold text-emerald-400">${(platformCoins / 100).toFixed(2)}</p>
            <p className="text-[10px] text-dim">{platformCoins} 🪙 acumulados</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-line p-3">
            <p className="text-[11px] text-dim">Ganado por creadores (50%)</p>
            <p className="text-2xl font-extrabold">${(creatorsCoins / 100).toFixed(2)}</p>
            <p className="text-[10px] text-dim">{creatorsCoins} 🪙 por liquidar</p>
          </div>
        </div>
        <p className="text-[10px] text-dim mt-2">Cada regalo se reparte a la mitad entre el creador y la plataforma. Aquí aparece el total desde el inicio.</p>
      </div>
    </div>
  );
}

// ============ Usuarios ============
// Lista de TODA la red + creador de "usuarios de promoción": perfiles
// que el dueño crea desde aquí para llenar la app de contenido de
// muestra con nombres reales. Botón "Actuar": publica como ese usuario
// (Blynk, Wyless, Zyless, Novedades, ShaamView) hasta que se sale del modo.
function Usuarios({ toast }: { toast: (m: string) => void }) {
  const { s, authUid, actAs, setActAs } = useStore();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [q, setQ] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [usuario, setUsuario] = useState("");
  const [bio, setBio] = useState("");
  const [grad, setGrad] = useState<[string, string]>(GRADS[0]);
  const [busy, setBusy] = useState(false);
  useEffect(() => subscribeAllUsers(setRows), []);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter((r) => (r.name || "").toLowerCase().includes(t) || (r.email || "").toLowerCase().includes(t) || r.uid.includes(t));
  }, [rows, q]);

  const crear = async () => {
    if (!authUid) { toast("No hay sesión activa"); return; }
    if (!nombre.trim() || !usuario.trim()) { toast("Faltan el nombre o el @usuario"); return; }
    setBusy(true);
    try {
      await adminCreatePromoUser(authUid, {
        name: nombre.trim(),
        handle: usuario.trim().replace("@", "").toLowerCase(),
        bio: bio.trim(),
        grad,
      });
      toast(`Usuario "${nombre.trim()}" creado: ya puedes Actuar como él y publicar`);
      setNombre(""); setUsuario(""); setBio("");
      setFormOpen(false);
    } catch {
      toast("No se pudo crear (verifica tu correo como admin)");
    }
    setBusy(false);
  };

  const del = async (r: AdminUserRow) => {
    if (!window.confirm(`¿Borrar el perfil de "${r.name || r.uid}"? También borra su saldo y su perfil de la red. La cuenta de acceso (contraseña) se elimina aparte desde Firebase Console.`)) return;
    try {
      await adminDeleteUserDoc(r.uid);
      if (actAs?.uid === r.uid) setActAs(null);
      toast("Perfil borrado de la red");
    } catch {
      toast("No se pudo borrar (verifica tu correo como admin)");
    }
  };
  const give = async (r: AdminUserRow) => {
    const v = window.prompt(`¿Cuántos Gold Coins REGALADOS por la app darle a "${r.name || r.uid}"? (No se pueden retirar como dinero; solo uso interno)`, "100");
    const n = Number(v);
    if (!n || n <= 0) return;
    try {
      await adminGiveCoins(r.uid, Math.round(n));
      toast(`Le regalaste ${Math.round(n)} coins de uso interno`);
    } catch {
      toast("No se pudo enviar (verifica tu correo como admin)");
    }
  };
  const ban = async (r: AdminUserRow) => {
    const target = !r.banned;
    if (target && !window.confirm(`¿BLOQUEAR a "${r.name || r.uid}"? No podrá usar la app y sus publicaciones se ocultarán de la red.`)) return;
    if (!target && !window.confirm(`¿Desbloquear a "${r.name || r.uid}"?`)) return;
    try {
      await adminBanUser(r.uid, target);
      toast(target ? "Usuario bloqueado" : "Usuario desbloqueado");
    } catch {
      toast("No se pudo actualizar (verifica tu correo como admin)");
    }
  };
  // Publicar como este usuario (modo promoción)
  const actuar = (r: AdminUserRow) => {
    const g = (r as any).grad as [string, string] | undefined;
    setActAs({ uid: r.uid, name: r.name || "Usuario", grad: g && g.length === 2 ? g : ["#8b5cf6", "#ec4899"] });
    toast(`Ahora publicas como "${r.name || "Usuario"}". Todo lo que crees queda a su nombre`);
  };
  // Borrar todo lo publicado por un usuario (sin borrar su perfil)
  const limpiar = async (r: AdminUserRow) => {
    if (!window.confirm(`¿Borrar TODO el contenido publicado por "${r.name || r.uid}"? (publicaciones, historias, animes y stickers). Su perfil sigue existiendo.`)) return;
    try {
      await adminDeleteUserContent(r.uid);
      toast("Contenido borrado por completo");
    } catch {
      toast("No se pudo borrar todo (verifica tu correo como admin)");
    }
  };

  return (
    <div className="space-y-3">
      {/* Banner del modo actuar */}
      {actAs && (
        <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-center gap-3">
          <Avatar name={actAs.name} grad={actAs.grad} size={38} />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm text-amber-300">Actuando como {actAs.name}</p>
            <p className="text-[11px] text-dim">Todo lo que publiques en la app queda con SU nombre, como un usuario real</p>
          </div>
          <button onClick={() => setActAs(null)}
            className="text-xs font-bold px-3 py-2 rounded-full border border-line hover:bg-white/5 shrink-0">Salir</button>
        </div>
      )}

      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, correo o ID"
          className="flex-1 bg-surface border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />
        <button onClick={() => setFormOpen((v) => !v)}
          className="grad text-white text-xs font-extrabold px-4 py-3 rounded-2xl shrink-0">+ Crear usuario</button>
      </div>

      {/* Formulario de usuario de promoción */}
      {formOpen && (
        <div className="rounded-3xl border border-line bg-surface p-4 space-y-2.5">
          <p className="font-bold text-sm">Nuevo usuario de promoción</p>
          <p className="text-[11px] text-dim">Un perfil más de la red (sin contraseña ni correo). Sirve para publicar contenido de muestra: publicaciones, canales, grupos, animes, stickers... Después lo borras desde aquí cuando lleguen usuarios reales.</p>
          <div className="flex gap-2">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej. Luna Márquez)"
              className="flex-1 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
            <input value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="@usuario"
              className="w-1/3 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
          </div>
          <input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Bio corta (opcional): artista, banda, tienda..."
            className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
          <p className="text-[11px] text-dim">Color del avatar:</p>
          <div className="flex gap-2 flex-wrap">
            {GRADS.map((g, i) => (
              <button key={i} onClick={() => setGrad(g)}
                className={`w-8 h-8 rounded-full border-2 transition ${grad[0] === g[0] && grad[1] === g[1] ? "border-white" : "border-transparent"}`}
                style={{ background: `linear-gradient(135deg, ${g[0]}, ${g[1]})` }} aria-label={`Color ${i + 1}`} />
            ))}
          </div>
          <button onClick={crear} disabled={busy}
            className="grad w-full text-white font-bold rounded-2xl py-3 text-sm disabled:opacity-60">
            {busy ? "Creando..." : "Crear usuario"}
          </button>
        </div>
      )}

      <p className="text-[11px] text-dim px-1">{rows.length} usuarios en total</p>
      {filtered.map((r) => (
        <div key={r.uid} className="rounded-3xl border border-line bg-surface p-4 flex items-center gap-3">
          <Avatar name={r.name || "?"} grad={((r as any).grad ?? ["#8b5cf6", "#ec4899"]) as [string, string]} size={40} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{r.name || "—"} {r.role === "admin" && <span className="text-[10px] grad text-white px-1.5 py-0.5 rounded-full ml-1">admin</span>}{r.promo && <span className="text-[10px] bg-sky-500/20 text-sky-400 px-1.5 py-0.5 rounded-full ml-1">promoción</span>}{r.banned && <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded-full ml-1">bloqueado</span>}{r.shaamAccess && <span className="text-[10px] bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-full ml-1">VIP ShaamView</span>}</p>
            <p className="text-[11px] text-dim truncate">{r.email || r.phone || r.uid}</p>
            <p className="text-[11px] text-dim">{r.goldCoins ?? 0} 🪙 compradas · {r.goldCoinsGifted ?? 0} 🪙 regaladas · ganó {coinsToUsd(r.giftsReceivedCoins ?? 0).toFixed(2)} USD</p>
          </div>
          {actAs?.uid === r.uid ? (
            <button onClick={() => setActAs(null)} className="text-xs font-bold px-3 py-2 rounded-full bg-amber-500/15 text-amber-400 shrink-0">Salir</button>
          ) : (
            <button onClick={() => actuar(r)} title="Publicar como este usuario"
              className="text-xs font-bold px-3 py-2 rounded-full bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 shrink-0">Actuar</button>
          )}
          <button onClick={() => give(r)} className="text-xs font-bold px-3 py-2 rounded-full border border-line hover:bg-white/5 shrink-0" title="Regalar coins">🪙</button>
          <button onClick={() => ban(r)} className={`text-xs font-bold px-3 py-2 rounded-full shrink-0 ${r.banned ? "border border-line hover:bg-white/5" : "bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"}`}>{r.banned ? "Desbloquear" : "Bloquear"}</button>
          {r.promo && <button onClick={() => limpiar(r)} className="text-xs font-bold px-3 py-2 rounded-full bg-white/10 text-dim hover:bg-white/15 shrink-0" title="Borrar todo lo que publicó">Contenido</button>}
          <button onClick={() => del(r)} className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 shrink-0">Borrar</button>
        </div>
      ))}
      {filtered.length === 0 && <p className="text-sm text-dim text-center py-6">Sin resultados</p>}
    </div>
  );
}

// ============ Compras de Gold Coins (ingresos reales de la app) ============
function Compras({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<GoldPurchaseDoc[]>([]);
  useEffect(() => subscribeGoldPurchases(setList), []);
  const reales = list.filter((p) => !p.demo);
  const totalUsd = reales.reduce((a, p) => a + (p.usd ?? 0), 0);
  const totalCoins = reales.reduce((a, p) => a + (p.coins ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Ingresos por venta de Gold Coins</p>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3">
            <p className="text-[10px] text-dim">Total cobrado</p>
            <p className="text-xl font-extrabold text-emerald-400">${totalUsd.toFixed(2)}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-line p-3">
            <p className="text-[10px] text-dim">Compras reales</p>
            <p className="text-xl font-extrabold">{reales.length}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-line p-3">
            <p className="text-[10px] text-dim">Monedas vendidas</p>
            <p className="text-xl font-extrabold">{totalCoins.toLocaleString("en-US")} 🪙</p>
          </div>
        </div>
        <p className="text-[10px] text-dim mt-2">Cada moneda se vende a $0.01 USD · pago con tarjeta por la pasarela de pagos. Las compras en modo pruebas no suman ingresos.</p>
      </div>
      {list.length === 0 && <p className="text-sm text-dim text-center py-6">Aún no hay compras de monedas</p>}
      {list.map((p) => (
        <div key={p.id} className="rounded-3xl border border-line bg-surface p-4 flex items-center gap-3">
          <span className="text-2xl">🪙</span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{p.name || p.uid}</p>
            <p className="text-[11px] text-dim">
              {p.coins.toLocaleString("en-US")} 🪙 · ${p.usd} USD · {p.demo ? <span className="text-amber-400">modo pruebas</span> : "tarjeta"}
            </p>
          </div>
          <span className="text-[10px] text-dim shrink-0">
            {p.createdAt?.seconds ? new Date(p.createdAt.seconds * 1000).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

// ============ Stickers para regalar (lista + "+ Agregar sticker") ============
const EMOJI_PICKS = ["✏️", "👟", "🤍", "🍩", "🧽", "📚", "👓", "🎀", "🧢", "🧦", "💙", "📔", "🎈", "🎁", "🌹", "🔥", "⭐", "👑", "💎", "🚀", "🪙", "🎉", "💖", "🎸"];
const COLOR_PICKS = ["#f59e0b", "#ec4899", "#7c3aed", "#3b82f6", "#10b981", "#ef4444", "#f97316"];

function Regalos({ toast }: { toast: (m: string) => void }) {
  const [items, setItems] = useState<GiftItem[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  useEffect(() => subscribeGiftCatalog((l) => setItems(l || [])), []);

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-dim px-1">100 Gold Coins = $1 USD. Estos stickers aparecen en los directos y todos ven su animación.</p>

      {/* Botón grande "+ Agregar sticker" */}
      <button onClick={() => setFormOpen(true)}
        className="w-full grad text-white font-extrabold rounded-3xl py-4 text-sm flex items-center justify-center gap-2 active:scale-[.99] transition shadow-lg">
        <Icon name="plus" size={18} /> Agregar sticker
      </button>

      {/* Lista de stickers */}
      <div className="grid grid-cols-3 gap-2">
        {items.map((g) => (
          <div key={g.id} className="rounded-2xl border border-line bg-surface p-3 text-center relative">
            <button onClick={async () => { try { await adminDeleteGift(g.id); } catch { toast("No se pudo borrar"); } }}
              className="absolute top-1.5 right-1.5 text-dim hover:text-rose-400" aria-label="Borrar"><Icon name="x" size={13} /></button>
            <p className="text-2xl">{g.emoji}</p>
            <p className="text-[11px] font-semibold truncate">{g.name}</p>
            <p className="text-[10px] text-dim">{(g.priceCoins ?? 0) > 0 ? `${g.priceCoins} 🪙` : "Gratis"}</p>
            <p className="text-[9px] truncate" style={{ color: "var(--accent)" }}>
              {g.animation && g.animation !== "auto" && g.animation !== "none"
                ? GIFT_ANIMATIONS.find((a) => a.id === g.animation)?.name ?? ""
                : g.animation === "none" ? "sin animación" : "IA · " + autoAnimFor(g.priceCoins ?? 0)}
            </p>
          </div>
        ))}
        {items.length === 0 && <p className="text-sm text-dim text-center py-6 col-span-3">Aún no hay stickers. Toca “Agregar sticker”.</p>}
      </div>

      {formOpen && <StickerForm onClose={() => setFormOpen(false)} toast={toast} />}
    </div>
  );
}

// Formulario "Agregar sticker": tipo, valor, gratis/de pago y animación IA
function StickerForm({ onClose, toast }: { onClose: () => void; toast: (m: string) => void }) {
  const [emoji, setEmoji] = useState("🎁");
  const [name, setName] = useState("");
  const [price, setPrice] = useState(3);
  const [free, setFree] = useState(false);
  const [anim, setAnim] = useState("auto");
  const [color, setColor] = useState("#f59e0b");
  const [saving, setSaving] = useState(false);
  // Clave para reiniciar la vista previa al cambiar de animación
  const [previewKey, setPreviewKey] = useState(0);
  useEffect(() => { setPreviewKey((k) => k + 1); }, [anim, emoji, color, free]);

  const finalPrice = free ? 0 : Math.max(0, Math.round(price || 0));
  const animName = GIFT_ANIMATIONS.find((a) => a.id === anim)?.name ?? "Auto";

  const save = async () => {
    if (!name.trim()) { toast("Ponle el tipo de sticker (su nombre)"); return; }
    setSaving(true);
    try {
      await adminSetGift({
        name: name.trim(), emoji: emoji || "🎁", priceCoins: finalPrice, active: true,
        free, animation: anim, color,
      });
      toast("Sticker agregado al catálogo de regalos");
      onClose();
    } catch {
      toast("No se pudo crear (verifica que tu correo esté en ADMIN_EMAILS y publicado en Firebase)");
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 grid place-items-end sm:place-items-center" onClick={onClose}>
      <div className="w-full sm:max-w-[440px] max-h-[88vh] overflow-y-auto bg-[var(--bg)] rounded-t-3xl sm:rounded-3xl border border-line" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-line sticky top-0 bg-[var(--bg)] z-10">
          <span className="w-9 h-9 rounded-2xl grad grid place-items-center text-white"><Icon name="plus" size={18} /></span>
          <div className="flex-1">
            <p className="font-bold text-sm">Agregar sticker</p>
            <p className="text-[11px] text-dim">Escribe el tipo y el valor; la IA crea su animación</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="x" size={18} /></button>
        </div>

        <div className="p-4 space-y-4">
          {/* Vista previa en vivo */}
          <div className="relative h-[180px] rounded-3xl border border-line overflow-hidden bg-black">
            <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 40%, ${color}33, #000 70%)` }} />
            <GiftFx key={previewKey} boxed durationMs={4200}
              event={{ giftName: name || "Sticker", emoji, coins: finalPrice, animation: anim, color, fromName: "Vista previa" }} />
          </div>

          {/* Emoji + tipo */}
          <div className="flex gap-2 items-start">
            <input value={emoji} onChange={(e) => setEmoji(e.target.value.slice(0, 4))}
              className="w-16 bg-white/5 border border-line rounded-2xl px-2 py-3 text-center text-2xl outline-none" />
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tipo de sticker (ej. Globo rojo)"
              className="flex-1 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {EMOJI_PICKS.map((e) => (
              <button key={e} onClick={() => setEmoji(e)}
                className={`w-9 h-9 rounded-xl text-xl grid place-items-center border transition ${emoji === e ? "grad border-transparent" : "border-line bg-white/5"}`}>{e}</button>
            ))}
          </div>

          {/* Valor */}
          <div className="rounded-3xl border border-line bg-surface p-4 space-y-2">
            <p className="font-bold text-sm">Valor</p>
            <button onClick={() => setFree((v) => !v)}
              className={`w-full flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold transition ${free ? "grad text-white" : "bg-white/5 border border-line text-dim"}`}>
              <span>Sticker gratis para los usuarios</span>
              <span className={`w-6 h-6 rounded-full grid place-items-center ${free ? "bg-white text-emerald-500" : "bg-white/15"}`}>{free ? "✓" : ""}</span>
            </button>
            {!free && (
              <div className="flex items-center gap-2">
                <input value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} type="number" min={0} max={100000}
                  className="w-24 bg-white/5 border border-line rounded-2xl px-3 py-3 text-sm text-center outline-none" />
                <p className="text-[12px] text-dim">Gold Coins · <b className="text-ink">= ${(finalPrice / 100).toFixed(2)} USD</b></p>
              </div>
            )}
            {free && <p className="text-[11px] text-dim">Los usuarios lo envían sin gastar coins (no genera ganancias).</p>}
          </div>

          {/* Animación */}
          <div className="rounded-3xl border border-line bg-surface p-4 space-y-2">
            <p className="font-bold text-sm">Animación en el directo</p>
            <select value={anim} onChange={(e) => setAnim(e.target.value)}
              className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none">
              {GIFT_ANIMATIONS.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            {anim === "auto" && (
              <p className="text-[11px] text-dim">La IA de Hey U! elegirá: <b className="text-ink">{autoAnimFor(finalPrice)}</b> para {finalPrice} 🪙 (más caro = más espectacular).</p>
            )}
            <div className="flex gap-1.5 flex-wrap pt-1">
              {COLOR_PICKS.map((c) => (
                <button key={c} onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 transition ${color === c ? "border-white scale-110" : "border-transparent"}`} style={{ background: c }} aria-label={c} />
              ))}
            </div>
          </div>

          <button onClick={() => void save()} disabled={saving}
            className="grad w-full text-white font-extrabold rounded-2xl py-3.5 text-sm disabled:opacity-60">
            {saving ? "Guardando…" : `Guardar sticker · ${animName}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============ Música ============
function Musica({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<MusicTrack[]>([]);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => subscribeMusic(setList), []);
  const add = async () => {
    if (!title.trim() || !url.trim()) { toast("Falta el título o el enlace del audio"); return; }
    try {
      await adminAddMusic({ title: title.trim(), artist: artist.trim() || "Biblioteca libre", url: url.trim(), free: true });
      setTitle(""); setArtist(""); setUrl("");
      toast("Música agregada a la biblioteca libre");
    } catch { toast("No se pudo agregar (verifica tu correo como admin)"); }
  };
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-dim px-1">Pega enlaces de audio MP3 con licencia libre (o sube los tuyos como dueño). Se usan en el editor de video.</p>
      <div className="rounded-3xl border border-line bg-surface p-4 space-y-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título de la canción" className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        <input value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Artista" className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enlace del archivo de audio (https://...mp3)" className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        <button onClick={add} className="grad w-full text-white font-bold rounded-2xl py-3 text-sm">Agregar a la biblioteca</button>
      </div>
      {list.map((m) => (
        <div key={m.id} className="rounded-3xl border border-line bg-surface p-4 flex items-center gap-3">
          <span className="w-9 h-9 rounded-full grad grid place-items-center text-white shrink-0"><Icon name="play" size={16} /></span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{m.title}</p>
            <p className="text-[11px] text-dim truncate">{m.artist}{m.free ? " · libre" : ""}</p>
          </div>
          <button onClick={async () => { try { await adminDeleteMusic(m.id); } catch { toast("No se pudo borrar"); } }}
            className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400 shrink-0">Borrar</button>
        </div>
      ))}
    </div>
  );
}

// ============ Publicidad ============
// El dueño crea anuncios y elige EN QUÉ SECCIÓN aparecen:
// todas, Blynk, Wyless, Zyless o ShaamView.
function Publicidad({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<AdDoc[]>([]);
  const [brand, setBrand] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [cta, setCta] = useState("Ver más");
  const [url, setUrl] = useState("");
  const [placement, setPlacement] = useState<AdDoc["placement"]>("todo");
  useEffect(() => subscribeAds(setList), []);
  const add = async () => {
    if (!brand.trim() || !title.trim()) { toast("Falta la marca o el título"); return; }
    try {
      await adminSetAd({ brand: brand.trim(), title: title.trim(), body: body.trim(), cta: cta.trim() || "Ver más", url: url.trim(), active: true, color: "#f97316", placement });
      setBrand(""); setTitle(""); setBody(""); setCta("Ver más"); setUrl("");
      const donde = AD_PLACEMENTS.find((p) => p.id === placement)?.label ?? "Todas las secciones";
      toast(`Anuncio creado (aparece en: ${donde})`);
    } catch { toast("No se pudo crear (verifica tu correo como admin)"); }
  };
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-dim px-1">Los anuncios activos aparecen marcados como "Publicidad" en la sección que elijas. Los antiguos sin ubicación se ven en todas.</p>
      <div className="rounded-3xl border border-line bg-surface p-4 space-y-2">
        <div className="flex gap-2">
          <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Marca" className="w-1/3 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título del anuncio" className="flex-1 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        </div>
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Descripción corta" className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        <div className="flex gap-2">
          <input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Botón" className="w-1/3 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enlace (opcional)" className="flex-1 bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none" />
        </div>
        <p className="text-[11px] text-dim pt-1">¿Dónde debe verse?</p>
        <div className="flex gap-2 flex-wrap">
          {AD_PLACEMENTS.map((p) => (
            <button key={p.id} onClick={() => setPlacement(p.id)}
              className={`text-xs font-bold px-3 py-2 rounded-full border transition ${placement === p.id ? "grad text-white border-transparent" : "border-line text-dim hover:bg-white/5"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <button onClick={add} className="grad w-full text-white font-bold rounded-2xl py-3 text-sm">Crear anuncio</button>
      </div>
      {list.map((a) => (
        <div key={a.id} className="rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <p className="font-bold text-sm flex-1 truncate">{a.brand} — {a.title}</p>
            <button onClick={() => adminSetAd({ ...a, active: !a.active }).catch(() => toast("No se pudo actualizar"))}
              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-full ${a.active ? "bg-emerald-500/15 text-emerald-400" : "bg-white/10 text-dim"}`}>
              {a.active ? "Activo" : "Pausado"}
            </button>
            <button onClick={async () => { try { await adminDeleteAd(a.id); } catch { toast("No se pudo borrar"); } }}
              className="text-xs font-bold px-2.5 py-1.5 rounded-full bg-rose-500/15 text-rose-400">Borrar</button>
          </div>
          {a.body && <p className="text-[12px] text-dim mt-1">{a.body}</p>}
          <p className="text-[10px] text-dim mt-1">Se ve en: {AD_PLACEMENTS.find((p) => p.id === (a.placement || "todo"))?.label ?? "Todas las secciones"}</p>
        </div>
      ))}
    </div>
  );
}

// ============ Retiros ============
function Retiros({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<WithdrawalDoc[]>([]);
  useEffect(() => subscribeWithdrawals(setList), []);
  const pend = list.filter((w) => w.status === "pendiente");
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-dim px-1">Cuando aceptas un retiro, transfieres ese dinero desde la cuenta de Hey U! a la cuenta personal del creador y lo marcas como "Pagado".</p>
      {pend.length === 0 && <p className="text-sm text-dim text-center py-6">Sin solicitudes pendientes</p>}
      {list.map((w) => (
        <div key={w.id} className="rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <p className="font-bold text-sm flex-1">{w.name || w.uid} — {w.usd} USD ({w.coins} 🪙)</p>
            <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${w.status === "pendiente" ? "bg-amber-500/15 text-amber-400" : w.status === "pagado" ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>
              {w.status}
            </span>
          </div>
          {w.status === "pendiente" && (
            <div className="flex gap-2 mt-3">
              <button onClick={async () => { try { await adminProcessWithdrawal(w.id, w.uid, "pagado"); toast("Marcado como pagado"); } catch { toast("No se pudo actualizar"); } }}
                className="flex-1 grad text-white font-bold rounded-2xl py-2.5 text-xs">Marcar pagado</button>
              <button onClick={async () => { try { await adminProcessWithdrawal(w.id, w.uid, "rechazado"); toast("Rechazado y coins devueltos"); } catch { toast("No se pudo actualizar"); } }}
                className="flex-1 bg-rose-500/15 text-rose-400 font-bold rounded-2xl py-2.5 text-xs">Rechazar y devolver</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ============ Borradores IA ============
function Borradores({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<StickerDraft[]>([]);
  useEffect(() => subscribeStickerDrafts(setList), []);
  const pend = list.filter((d) => d.status === "pendiente");
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-dim px-1">Los creadores con nivel 25 de donador proponen stickers con IA. Apruébalos para añadirlos al catálogo de regalos o recházalos.</p>
      {pend.length === 0 && <p className="text-sm text-dim text-center py-6">Sin borradores pendientes</p>}
      {list.map((d) => (
        <div key={d.id} className="rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl grid place-items-center text-2xl" style={{ background: d.color || "#8b5cf6" }}>{d.emoji}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate">{d.name}</p>
              <p className="text-[11px] text-dim truncate">{d.priceCoins} 🪙 · "{d.prompt}"</p>
            </div>
            {d.status !== "pendiente" && <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-white/10 text-dim">{d.status}</span>}
          </div>
          {d.status === "pendiente" && (
            <div className="flex gap-2 mt-3">
              <button onClick={async () => { try { await adminSetGift({ name: d.name, emoji: d.emoji, priceCoins: d.priceCoins, active: true }); await adminSetDraftStatus(d.id, "aprobado"); toast("Sticker publicado en el catálogo"); } catch { toast("No se pudo aprobar"); } }}
                className="flex-1 grad text-white font-bold rounded-2xl py-2.5 text-xs">Aprobar y publicar</button>
              <button onClick={async () => { try { await adminSetDraftStatus(d.id, "rechazado"); toast("Rechazado"); } catch { toast("No se pudo actualizar"); } }}
                className="flex-1 bg-rose-500/15 text-rose-400 font-bold rounded-2xl py-2.5 text-xs">Rechazar</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ============ ShaamView · configuración y accesos ============
function ShaamAdmin({ toast }: { toast: (m: string) => void }) {
  const [stats, setStats] = useState<{ stories: number; chapters: number; kids: number } | null>(null);
  const [cfg, setCfg] = useState<ShaamConfig>({ enabled: true, openToAll: true });
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => { shaamStatsAdmin().then(setStats).catch(() => setStats(null)); }, []);
  useEffect(() => subscribeShaamConfig(setCfg), []);
  useEffect(() => subscribeAllUsers(setRows), []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows.slice(0, 40);
    return rows.filter((r) => (r.name || "").toLowerCase().includes(t) || (r.email || "").toLowerCase().includes(t) || r.uid.includes(t)).slice(0, 40);
  }, [rows, q]);

  const toggle = async (patch: Partial<ShaamConfig>, label: string) => {
    try {
      await adminSetShaamConfig(patch);
      setCfg((c) => ({ ...c, ...patch }));
      toast(label);
    } catch { toast("No se pudo guardar (verifica tu rol de admin)"); }
  };
  const access = async (r: AdminUserRow, granted: boolean) => {
    try {
      await adminSetShaamAccess(r.uid, granted);
      toast(granted ? `Acceso VIP a ShaamView dado a ${r.name || "usuario"}` : `Acceso VIP quitado a ${r.name || "usuario"}`);
    } catch { toast("No se pudo actualizar (verifica tu rol de admin)"); }
  };
  const resetFree = async (r: AdminUserRow) => {
    try {
      await adminResetShaamFree(r.uid);
      toast(`Creaciones gratis reiniciadas para ${r.name || "usuario"}`);
    } catch { toast("No se pudo reiniciar"); }
  };

  return (
    <div className="space-y-3">
      {/* Estadísticas */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <p className="text-[10px] text-dim">Historias</p>
          <p className="text-xl font-extrabold">{stats?.stories ?? "—"}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <p className="text-[10px] text-dim">Capítulos</p>
          <p className="text-xl font-extrabold">{stats?.chapters ?? "—"}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <p className="text-[10px] text-dim">Modo kids</p>
          <p className="text-xl font-extrabold">{stats?.kids ?? "—"}</p>
        </div>
      </div>

      {/* Economy de ShaamView */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Cómo se paga ShaamView</p>
        <p className="text-[11px] text-dim mt-1.5">
          Cada usuario tiene <b>{SHAM_FREE_USES} creaciones gratis CADA DÍA</b> (hasta nueva orden; crear el capítulo 1 o continuar la historia cuenta igual) y se reinician solas al amanecer.
          Después, cada capítulo cuesta <b>{SHAM_COST_COINS} Gold Coins</b> (salen primero de las regaladas y luego de las compradas).
          Tú puedes regalar coins desde la sección Usuarios o dar acceso VIP sin límite abajo.
        </p>
      </div>

      {/* Interruptores de la sección */}
      <div className="rounded-3xl border border-line bg-surface p-4 space-y-3">
        <p className="font-bold text-sm">Disponibilidad de la sección</p>
        <button onClick={() => toggle({ enabled: !cfg.enabled }, cfg.enabled ? "ShaamView desactivada" : "ShaamView activada")}
          className="w-full rounded-2xl border border-line bg-white/5 px-4 py-3 flex items-center gap-3">
          <span className="text-left flex-1">
            <p className="text-sm font-bold">Sección activada</p>
            <p className="text-[10px] text-dim">Si la apagas, todos ven «en mantenimiento»</p>
          </span>
          <span className={`w-9 h-5 rounded-full relative transition ${cfg.enabled ? "bg-emerald-500" : "bg-white/15"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${cfg.enabled ? "left-[18px]" : "left-0.5"}`} />
          </span>
        </button>
        <button onClick={() => toggle({ openToAll: !cfg.openToAll }, cfg.openToAll ? "Ahora es privada (solo VIP)" : "Abierta para todos")}
          className="w-full rounded-2xl border border-line bg-white/5 px-4 py-3 flex items-center gap-3">
          <span className="text-left flex-1">
            <p className="text-sm font-bold">Abierta para todos</p>
            <p className="text-[10px] text-dim">Si la apagas, solo entra quien tenga acceso VIP</p>
          </span>
          <span className={`w-9 h-5 rounded-full relative transition ${cfg.openToAll ? "bg-emerald-500" : "bg-white/15"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${cfg.openToAll ? "left-[18px]" : "left-0.5"}`} />
          </span>
        </button>
      </div>

      {/* Accesos VIP por usuario */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Acceso VIP a ShaamView</p>
        <p className="text-[11px] text-dim mt-1">Los usuarios con VIP usan ShaamView sin límite y sin gastar coins. Tu cuenta de administrador siempre tiene acceso.</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar usuario por nombre, correo o ID"
          className="w-full bg-white/5 border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)] mt-3" />
        <div className="mt-3 space-y-2">
          {filtered.map((r) => (
            <div key={r.uid} className="rounded-2xl border border-line px-4 py-3 flex items-center gap-3">
              <Avatar name={r.name || "?"} grad={["#f97316", "#fbbf24"]} size={34} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{r.name || "—"} {r.shaamAccess && <span className="text-[9px] font-extrabold bg-orange-500/20 text-orange-400 px-1.5 py-0.5 rounded-full ml-1">VIP</span>}</p>
                <p className="text-[10px] text-dim truncate">{r.email || r.phone || r.uid}</p>
              </div>
              <button onClick={() => r.shaamAccess ? access(r, false) : access(r, true)}
                className={`text-[11px] font-bold px-3 py-2 rounded-full shrink-0 ${r.shaamAccess ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-400"}`}>
                {r.shaamAccess ? "Quitar" : "Dar acceso"}
              </button>
              <button onClick={() => resetFree(r)} className="text-[11px] font-bold px-3 py-2 rounded-full border border-line shrink-0" title="Reinicia las 3 creaciones gratis de hoy">Reset</button>
            </div>
          ))}
          {filtered.length === 0 && <p className="text-sm text-dim text-center py-4">Sin usuarios</p>}
        </div>
      </div>
    </div>
  );
}

// ============ Moderación · publicaciones de la red ============
// El dueño borra publicaciones que rompan las reglas. Al borrar:
//  · La publicación desaparece de la red (se guarda en "revisiones")
//  · El autor recibe un mensaje en Wyless del chat oficial de Hey U!
//    con el motivo y el botón "Enviar a verificación"
//  · Si el autor pide verificación, la solicitud aparece aquí para
//    RESTAURARLA o mantenerla eliminada.
function Moderacion({ toast }: { toast: (m: string) => void }) {
  const [tab, setTab] = useState<"posts" | "stories" | "canal" | "verif">("posts");
  const [rows, setRows] = useState<AdminPostRow[]>([]);
  const [stories, setStories] = useState<AdminStoryRow[]>([]);
  const [msgs, setMsgs] = useState<AdminChannelMsgRow[]>([]);
  const [verif, setVerif] = useState<RevisionDoc[]>([]);
  const [q, setQ] = useState("");
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  useEffect(() => subscribeAllPostsAdmin(setRows), []);
  useEffect(() => subscribeAllStoriesAdmin(setStories), []);
  useEffect(() => subscribeVerificaciones(setVerif), []);
  const loadMsgs = async () => {
    setLoadingMsgs(true);
    try { setMsgs(await fetchChannelMessagesAdmin()); } catch { setMsgs([]); }
    setLoadingMsgs(false);
  };
  useEffect(() => { if (tab === "canal" && msgs.length === 0) void loadMsgs(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = tab === "stories" ? stories : rows;
    if (!t) return base as any[];
    return base.filter((r: any) => (r.name || "").toLowerCase().includes(t) || (r.text || "").toLowerCase().includes(t));
  }, [rows, stories, q, tab]);
  const filteredMsgs = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return msgs;
    return msgs.filter((r) => (r.name || "").toLowerCase().includes(t) || (r.text || "").toLowerCase().includes(t));
  }, [msgs, q]);

  // Pide el motivo y borra + avisa al autor
  const removeConAviso = async (input: {
    kind: "blynk" | "zyless" | "novedades"; docId: ID; channelId?: ID;
    uid: ID; name?: string; text?: string; media?: string; label: string; data?: Record<string, unknown>;
  }) => {
    const motivo = window.prompt(`Motivo que verá "${input.name || "el autor"}" en su aviso (puedes editarlo):`, MOTIVO_BASE);
    if (!motivo) return; // cancelado
    try {
      await adminRemovePublicacion({ ...input, motivo });
      toast("Publicación borrada · el autor recibió el aviso en Wyless");
    } catch {
      toast("No se pudo borrar (verifica tu rol de admin)");
    }
  };

  const tabs: { id: typeof tab; label: string; n?: number }[] = [
    { id: "posts", label: "Blynk", n: rows.length },
    { id: "stories", label: "Novedades", n: stories.length },
    { id: "canal", label: "Zyless", n: msgs.length },
    { id: "verif", label: "Verificaciones", n: verif.length },
  ];

  return (
    <div className="space-y-3">
      {/* Solicitudes de verificación pendientes (siempre visibles arriba) */}
      {verif.length > 0 && (
        <div className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="font-bold text-sm text-amber-300">{verif.length} solicitud{verif.length > 1 ? "es" : ""} de verificación</p>
          <p className="text-[11px] text-dim mt-0.5 mb-3">El autor no está de acuerdo y pidió una segunda revisión. Si era un error, restaura la publicación: vuelve a la red y el autor recibe la buena noticia.</p>
          <div className="space-y-2">
            {verif.map((v) => (
              <div key={v.id} className="rounded-2xl border border-line bg-surface p-3">
                <p className="text-sm font-semibold truncate">{v.name || "—"} <span className="text-[10px] text-dim font-normal">· {v.label || v.kind}</span></p>
                {v.text && <p className="text-xs text-dim mt-0.5 line-clamp-2">"{v.text}"</p>}
                <p className="text-[10px] text-dim mt-1">Motivo del borrado: {v.motivo}</p>
                <div className="flex gap-2 mt-2.5">
                  <button onClick={async () => { try { await adminRestoreRevision(v); toast("Publicación restaurada: ya vuelve a verse en la red"); } catch { toast("No se pudo restaurar"); } }}
                    className="flex-1 grad text-white font-bold rounded-xl py-2.5 text-xs">Restaurar publicación</button>
                  <button onClick={async () => { try { await adminKeepDeleted(v); toast("Se mantiene eliminada; el autor recibió la respuesta"); } catch { toast("No se pudo actualizar"); } }}
                    className="flex-1 bg-rose-500/15 text-rose-400 font-bold rounded-xl py-2.5 text-xs">Mantener borrada</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pestañas por sección */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`whitespace-nowrap text-xs font-bold px-3.5 py-2 rounded-full border transition ${tab === t.id ? "grad text-white border-transparent" : "border-line text-dim hover:bg-white/5"}`}>
            {t.label}{typeof t.n === "number" ? ` (${t.n})` : ""}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-dim px-1">Borra lo que rompa las normas. El autor siempre recibe un mensaje con el motivo y puede pedir verificación.</p>
      {tab === "canal" && (
        <button onClick={() => void loadMsgs()} disabled={loadingMsgs}
          className="text-xs font-bold px-3 py-2 rounded-full border border-line hover:bg-white/5">
          {loadingMsgs ? "Buscando..." : "Actualizar lista"}
        </button>
      )}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por autor o texto"
        className="w-full bg-surface border border-line rounded-2xl px-4 py-3 text-sm outline-none focus:border-[var(--accent)]" />

      {/* Blynk y Novedades (misma estructura de fila) */}
      {tab !== "canal" && filtered.map((r: any) => (
        <div key={r.id} className="rounded-3xl border border-line bg-surface p-4 flex items-start gap-3">
          <Avatar name={r.name || "?"} grad={(r.grad ?? ["#8b5cf6", "#ec4899"]) as [string, string]} size={38} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{r.name || "—"} <span className="text-[10px] text-dim font-normal">· {tab === "stories" ? "Novedades (24 h)" : "Blynk"} · {r.at ? new Date(r.at).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : ""}</span></p>
            <p className="text-xs text-dim mt-0.5 line-clamp-3">{r.text || (r.media ? "(solo foto/video)" : "(sin texto)")}</p>
          </div>
          <button onClick={() => removeConAviso({
            kind: tab === "stories" ? "novedades" : "blynk",
            docId: r.id, uid: r.uid, name: r.name, text: r.text, media: r.media,
            label: tab === "stories" ? "Novedades" : "Blynk",
            data: { ...(tab === "stories" ? { uid: r.uid, name: r.name, text: r.text, media: r.media, kind: r.kind, at: r.at, grad: r.grad, expiresAt: r.expiresAt, seenBy: r.seenBy } : r) },
          })}
            className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 shrink-0">Borrar</button>
        </div>
      ))}

      {/* Mensajes de canales de Zyless */}
      {tab === "canal" && filteredMsgs.map((r) => (
        <div key={r.channelId + "__" + r.id} className="rounded-3xl border border-line bg-surface p-4 flex items-start gap-3">
          <Avatar name={r.name || "?"} grad={["#8b5cf6", "#ec4899"]} size={38} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{r.name || "—"} <span className="text-[10px] text-dim font-normal">· Zyless · canal {r.channelId.slice(0, 6)}...</span></p>
            <p className="text-xs text-dim mt-0.5 line-clamp-3">{r.text || (r.media ? "(adjunto)" : "(sin texto)")}</p>
          </div>
          <button onClick={() => removeConAviso({
            kind: "zyless", docId: r.id, channelId: r.channelId, uid: r.uid, name: r.name, text: r.text, media: r.media,
            label: "Zyless",
            data: { uid: r.uid, name: r.name, text: r.text, media: r.media, kind: r.mediaKind, at: r.at },
          })}
            className="text-xs font-bold px-3 py-2 rounded-full bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 shrink-0">Borrar</button>
        </div>
      ))}

      {(tab === "canal" ? filteredMsgs.length : filtered.length) === 0 && <p className="text-sm text-dim text-center py-6">No hay publicaciones</p>}
    </div>
  );
}

// ============ Muestras de la comunidad · interruptor del dueño ============
// Encendidas: los nuevos visitantes ven ejemplos en Blynk, Zyless,
// Novedades y ShaamView. Apagadas: se ocultan para todos (ideal cuando
// ya hay usuarios reales publicando).
function MuestrasAdmin({ toast }: { toast: (m: string) => void }) {
  const [on, setOn] = useState(true);
  useEffect(() => subscribeMuestrasOn(setOn), []);
  const toggle = async () => {
    const next = !on;
    setOn(next);
    try { await adminSetMuestrasOn(next); toast(next ? "Muestras ENCENDIDAS para todos" : "Muestras APAGADAS para todos"); }
    catch { setOn(!next); toast("No se pudo guardar (verifica tu rol de admin)"); }
  };
  return (
    <div className="space-y-3">
      <div className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-bold text-sm">Muestras de la comunidad</p>
            <p className="text-[11px] text-dim mt-0.5">Ejemplos que ve la gente que entra por primera vez: los 4 animes de ShaamView, publicaciones de Blynk, canales de Zyless e historias de Novedades.</p>
          </div>
          <button onClick={toggle}
            className={`relative w-14 h-8 rounded-full transition shrink-0 ${on ? "bg-emerald-500" : "bg-white/15"}`}
            aria-label="Activar o apagar las muestras">
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "left-7" : "left-1"}`} />
          </button>
        </div>
        <p className="text-[11px] text-dim mt-3">
          Cuando ya haya usuarios reales publicando, apaga el interruptor y las muestras desaparecen para TODOS al instante.
          El contenido de los usuarios de promoción (creados desde la sección Usuarios) NO es muestra: es contenido real de la
          red que se borra desde Usuarios → Contenido / Borrar.
        </p>
      </div>
      <div className="rounded-3xl border border-sky-500/30 bg-sky-500/10 p-4">
        <p className="font-bold text-sm text-sky-300">Cómo limpiar la app cuando crezca</p>
        <ul className="text-[12px] text-dim mt-2 space-y-1.5">
          <li>• Muestras fijas: apágalas aquí (sirven mientras no hay contenido real).</li>
          <li>• Usuarios de promoción: en Usuarios usa "Contenido" para borrar todo lo publicado y "Borrar" para quitar el perfil.</li>
          <li>• Publicaciones reales que rompan reglas: bórralas en Moderación (el autor recibe aviso).</li>
        </ul>
      </div>
    </div>
  );
}

// ============ Monetización ============
// Todo lo que genera dinero en un solo lugar: interruptor de anuncios,
// frecuencia, creador de anuncios, ingresos de Gold Coins y precios.
function Monetizacion({ toast }: { toast: (m: string) => void }) {
  const [m, setM] = useState<MonetizationConfig>({ adsOn: true, adsEvery: 4 });
  const [purchases, setPurchases] = useState<GoldPurchaseDoc[]>([]);
  useEffect(() => subscribeMonetization(setM), []);
  useEffect(() => subscribeGoldPurchases(setPurchases), []);

  const reales = purchases.filter((p) => !p.demo);
  const ingresoUsd = reales.reduce((a, p) => a + (p.usd || 0), 0);
  const monedasVendidas = reales.reduce((a, p) => a + (p.coins || 0), 0);

  const toggleAds = async () => {
    const next = !m.adsOn;
    setM((prev) => ({ ...prev, adsOn: next }));
    try { await adminSetMonetization({ adsOn: next }); toast(next ? "Anuncios ACTIVADOS en Blynk" : "Anuncios APAGADOS en Blynk"); }
    catch { setM((prev) => ({ ...prev, adsOn: !next })); toast("No se pudo guardar (verifica tu rol de admin)"); }
  };
  const setEvery = async (n: number) => {
    const prev = m.adsEvery;
    setM((p) => ({ ...p, adsEvery: n }));
    try { await adminSetMonetization({ adsEvery: n }); toast(`Un anuncio cada ${n} publicaciones`); }
    catch { setM((p) => ({ ...p, adsEvery: prev })); toast("No se pudo guardar"); }
  };

  return (
    <div className="space-y-3">
      {/* Interruptor maestro de anuncios */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="font-bold text-sm">Anuncios en Blynk</p>
            <p className="text-[11px] text-dim mt-0.5">El interruptor general de la publicidad de la red. Se aplica a todos los usuarios al instante.</p>
          </div>
          <button onClick={toggleAds}
            className={`relative w-14 h-8 rounded-full transition shrink-0 ${m.adsOn ? "bg-emerald-500" : "bg-white/15"}`}
            aria-label="Activar o apagar anuncios">
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${m.adsOn ? "left-7" : "left-1"}`} />
          </button>
        </div>
        {m.adsOn && (
          <div className="mt-4">
            <p className="text-[11px] text-dim mb-2">Frecuencia: un anuncio cada...</p>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 6, 8].map((n) => (
                <button key={n} onClick={() => setEvery(n)}
                  className={`py-2 rounded-2xl text-xs font-bold border transition ${m.adsEvery === n ? "grad text-white border-transparent" : "border-line bg-white/5 text-dim"}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Ingresos de Gold Coins */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Ingresos de Gold Coins</p>
        <div className="grid grid-cols-3 gap-3 mt-3">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3">
            <p className="text-[10px] text-dim">Vendido</p>
            <p className="text-xl font-extrabold text-emerald-400">${ingresoUsd.toFixed(2)}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-line p-3">
            <p className="text-[10px] text-dim">Compras</p>
            <p className="text-xl font-extrabold">{reales.length}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-line p-3">
            <p className="text-[10px] text-dim">Monedas</p>
            <p className="text-xl font-extrabold">{monedasVendidas.toLocaleString("es-MX")}</p>
          </div>
        </div>
        <p className="text-[10px] text-dim mt-2">Cada moneda vale $0.01 USD. La venta se acredita cuando la pasarela confirma el pago.</p>
      </div>

      {/* Paquetes de venta (precios fijados en el servidor) */}
      <div className="rounded-3xl border border-line bg-surface p-4">
        <p className="font-bold text-sm">Paquetes de Gold Coins a la venta</p>
        <div className="grid grid-cols-3 gap-2 mt-3">
          {[[1000, 10], [1500, 15], [2000, 20], [3000, 30], [5000, 50], [10000, 100]].map(([c, d]) => (
            <div key={d} className="rounded-2xl border border-line bg-white/5 p-2.5 text-center">
              <p className="text-xs font-bold">{Number(c).toLocaleString("es-MX")} 🪙</p>
              <p className="text-[10px] text-dim">${d} USD</p>
            </div>
          ))}
        </div>
        <p className="text-[10px] text-dim mt-2">Los precios los fija el servidor para que nadie los altere. Si quieres cambiarlos, pídemelo y los ajusto.</p>
      </div>

      {/* Ideas rápidas para ganar más */}
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-4">
        <p className="font-bold text-sm text-amber-300">Formas de monetizar con Hey U!</p>
        <ul className="text-[12px] text-dim mt-2 space-y-1.5">
          <li>• Vende espacios: contacta negocios y crea su anuncio aquí mismo (abajo).</li>
          <li>• Vende VIP: da acceso sin límite a ShaamView desde la sección ShaamView.</li>
          <li>• Vende Gold Coins: ya tienen su tienda en el Monedero con pagos por tarjeta.</li>
          <li>• Vende stickers destacados: aprueba borradores con IA en la sección de borradores.</li>
        </ul>
      </div>

      {/* El creador y la lista de anuncios, reutilizados de Publicidad */}
      <Publicidad toast={toast} />
    </div>
  );
}

// ============ Diagnóstico ============
// El agente interno: prueba a Firestore, Wyless, Blynk, el monedero,
// la publicidad, las APIs de IA y la versión instalada, y muestra
// un semáforo por área. Se ejecuta solo al abrir la sección.
function Diagnostico({ toast }: { toast: (m: string) => void }) {
  const [rows, setRows] = useState<DiagRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [runId, setRunId] = useState(0);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setRows(null);
    diagRun()
      .then((r) => { if (alive) setRows(r); })
      .catch(() => { if (alive) { setRows([]); toast("No se pudo completar el chequeo"); } })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [runId]); // eslint-disable-line react-hooks/exhaustive-deps

  const errores = rows?.filter((r) => r.state === "error").length ?? 0;
  const lentos = rows?.filter((r) => r.state === "lento").length ?? 0;
  const ok = rows?.filter((r) => r.state === "ok").length ?? 0;

  return (
    <div className="space-y-3">
      <div className={`rounded-3xl border p-4 ${!rows ? "border-line bg-surface" : errores > 0 ? "border-rose-500/40 bg-rose-500/10" : lentos > 0 ? "border-amber-500/40 bg-amber-500/10" : "border-emerald-500/40 bg-emerald-500/10"}`}>
        {!rows || busy ? (
          <p className="font-bold text-sm">Revisando toda la app... un momento.</p>
        ) : errores > 0 ? (
          <>
            <p className="font-bold text-sm text-rose-400">{errores} problema{errores > 1 ? "s" : ""} necesita{errores > 1 ? "n" : ""} atención</p>
            <p className="text-[12px] text-dim mt-1">Revisa las filas en rojo. Si es un índice de Firestore, abre el enlace que aparece en el error del navegador y dale "Crear índice".</p>
          </>
        ) : lentos > 0 ? (
          <>
            <p className="font-bold text-sm text-amber-400">Todo funciona · {lentos} área{lentos > 1 ? "s" : ""} va lenta{lentos > 1 ? "s" : ""}</p>
            <p className="text-[12px] text-dim mt-1">Las áreas en ámbar tardaron más de 7 s. Suele arreglarse solo o creando un índice en Firestore.</p>
          </>
        ) : (
          <>
            <p className="font-bold text-sm text-emerald-400">Todo funciona · {ok} de {rows.length} áreas al 100</p>
            <p className="text-[12px] text-dim mt-1">La red está sana: base de datos, chats, publicaciones, monedero, publicidad e IA responden bien.</p>
          </>
        )}
      </div>

      <button onClick={() => setRunId((v) => v + 1)} disabled={busy}
        className="grad w-full text-white font-bold rounded-2xl py-3 text-sm disabled:opacity-60">
        {busy ? "Revisando..." : "Volver a revisar ahora"}
      </button>

      {rows && rows.map((r) => (
        <div key={r.name} className="rounded-3xl border border-line bg-surface p-4 flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full shrink-0 ${r.state === "ok" ? "bg-emerald-400" : r.state === "lento" ? "bg-amber-400" : "bg-rose-500"}`} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">{r.name}</p>
            <p className="text-[11px] text-dim mt-0.5">{r.detail}</p>
          </div>
          {r.ms > 0 && <span className="text-[10px] text-dim shrink-0">{(r.ms / 1000).toFixed(1)} s</span>}
        </div>
      ))}

      <p className="text-[10px] text-dim px-1">Este chequeo corre en tu aparato contra la red real de Hey U!: si aquí está en verde, la app funciona para tus usuarios.</p>
    </div>
  );
}
