// ============================================================
// REGALOS EN DIRECTOS + GOLD COINS (economía de Hey U!)
//
//  • 100 Gold Coins = 1 dólar estadounidense.
//  • Regalos de la lista oficial (el admin puede añadir más).
//  • Nivel de donador: cada 100 coins regalados subes 1 nivel.
//  • El creador acumula coins recibidos → los convierte en dinero
//    real desde su Monedero (retiros de $5/$10/$20/$50/$100 USD).
// ============================================================
"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useStore } from "./store";
import { Icon } from "./icons";
import { subscribeGiftCatalog, sendGiftCloud, subscribeMyProfile, subscribeFanLevel, fanLevelOf, FAN_NAMES, DONOR_COINS_PER_LEVEL, COIN_PACKS, creditPurchaseCloud } from "./cloud";
import type { GiftItem, MyGoldInfo } from "./cloud";

// Catálogo inicial (se publica en Firestore la primera vez y desde ahí manda el admin)
export const DEFAULT_GIFTS: Omit<GiftItem, "id">[] = [
  { name: "Lápiz",        emoji: "✏️", priceCoins: 1, active: true },
  { name: "Zapato",       emoji: "👟", priceCoins: 1, active: true },
  { name: "Rosa blanca",  emoji: "🤍", priceCoins: 1, active: true },
  { name: "Dona",         emoji: "🍩", priceCoins: 1, active: true },
  { name: "Goma de borrar", emoji: "🧽", priceCoins: 1, active: true },
  { name: "Libro",        emoji: "📚", priceCoins: 1, active: true },
  { name: "Lentes",       emoji: "👓", priceCoins: 1, active: true },
  { name: "Moño",         emoji: "🎀", priceCoins: 1, active: true },
  { name: "Gorra",        emoji: "🧢", priceCoins: 3, active: true },
  { name: "Calceta",      emoji: "🧦", priceCoins: 3, active: true },
  { name: "Rosa azul",    emoji: "💙", priceCoins: 3, active: true },
  { name: "Agenda",       emoji: "📔", priceCoins: 3, active: true },
  { name: "Globo rojo",   emoji: "🎈", priceCoins: 3, active: true },
];

export function coinsToUsd(coins: number): number {
  return Math.round(coins) / 100;
}
export function usdToCoins(usd: number): number {
  return Math.round(usd * 100);
}

// Catálogo = los 13 clásicos SIEMPRE + los que añade el admin
// (si un clásico se renombra en Firestore, gana la versión de Firestore)
export function useGiftCatalog(): GiftItem[] {
  const [items, setItems] = useState<GiftItem[] | null>(null);
  useEffect(() => subscribeGiftCatalog((list) => setItems(list)), []);
  const base = DEFAULT_GIFTS.map((g, i) => ({ ...g, id: "local-" + i }));
  if (!items || !items.length) return base;
  const norm = (n: string) => n.trim().toLowerCase();
  const adminNames = new Set(items.map((g) => norm(g.name)));
  const merged = [...base.filter((g) => !adminNames.has(norm(g.name))), ...items];
  return merged;
}

// Datos de gold del usuario propio (saldo, enviado, recibido, nivel)
export function useMyGold(): MyGoldInfo | null {
  const { authUid } = useStore();
  const [gold, setGold] = useState<MyGoldInfo | null>(null);
  useEffect(() => {
    if (!authUid) { setGold(null); return () => {}; }
    return subscribeMyProfile(authUid, setGold);
  }, [authUid]);
  return gold;
}

export function donorLevelOf(coinsSent: number): number {
  return Math.floor((coinsSent || 0) / DONOR_COINS_PER_LEVEL);
}

// ============ Barra de regalos para el espectador del directo ============
export function GiftBar({ channelId, hostUid }: { channelId: string; hostUid: string }) {
  const { authUid, toast } = useStore();
  const gifts = useGiftCatalog();
  const gold = useMyGold();
  const [open, setOpen] = useState(false);
  const [fanCoins, setFanCoins] = useState(0);
  // Saldo total = monedas compradas + monedas regaladas por la app
  const balance = (gold?.goldCoins ?? 0) + (gold?.goldCoinsGifted ?? 0);
  useEffect(() => {
    return subscribeFanLevel(channelId, authUid, setFanCoins);
  }, [channelId, authUid]);
  const fanLvl = fanLevelOf(fanCoins);

  const send = async (g: GiftItem) => {
    if (!authUid) { toast("Entra con tu cuenta para regalar"); return; }
    if ((g.priceCoins ?? 0) > 0 && balance < g.priceCoins) { toast("No tienes suficientes Gold Coins"); return; }
    try {
      await sendGiftCloud(channelId, hostUid, g);
      toast(`Enviaste ${g.name} al creador`);
    } catch {
      toast("No se pudo enviar el regalo");
    }
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 bg-white/10 backdrop-blur text-white text-xs font-bold px-3 py-2 rounded-full border border-white/15">
        <span>🎁</span> Regalos
        <span className="opacity-80">· {balance} 🪙</span>
      </button>
      {open && (
        <div className="absolute bottom-12 left-0 w-[290px] max-h-[300px] overflow-y-auto bg-surface border border-line rounded-3xl shadow-2xl p-3">
          <div className="flex items-start justify-between gap-2 px-1 pb-2">
            <p className="text-[11px] text-dim">
              100 Gold Coins = $1 USD · Tus coins: <b className="text-ink">{balance}</b> 🪙
              {(gold?.goldCoinsGifted ?? 0) > 0 && <span> · {gold?.goldCoinsGifted} regaladas</span>}
            </p>
            <button onClick={() => { setOpen(false); window.dispatchEvent(new Event("heyu-wallet")); }}
              className="text-[11px] font-bold grad text-white px-2.5 py-1.5 rounded-full shrink-0 active:scale-95 transition">＋ Comprar</button>
          </div>
          {fanLvl > 0 && (
            <p className="text-[11px] font-bold px-1 pb-2" style={{ color: "var(--accent)" }}>
              {FAN_NAMES[fanLvl]} · nivel {fanLvl} con este creador
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            {gifts.filter((g) => g.active !== false).map((g) => (
              <button key={g.id} onClick={() => send(g)}
                className="flex flex-col items-center gap-1 rounded-2xl bg-white/5 border border-line px-1 py-2 hover:bg-white/10 active:scale-95 transition">
                <span className="text-2xl leading-none">{g.emoji}</span>
                <span className="text-[10px] font-semibold truncate w-full text-center">{g.name}</span>
                {(g.priceCoins ?? 0) > 0
                  ? <span className="text-[10px]" style={{ color: "var(--accent)" }}>{g.priceCoins} 🪙</span>
                  : <span className="text-[10px] font-bold text-emerald-400">Gratis</span>}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-dim px-1 pt-2">
            Nivel de donador: <b className="text-ink">{donorLevelOf(gold?.giftsSentCoins ?? 0)}</b> · al llegar al <b>nivel 25</b> se desbloquea "Crear con IA"
          </p>
        </div>
      )}
    </div>
  );
}

// ============ Monedero Gold Coins (perfil/ajustes) ============
export const WITHDRAW_USD = [5, 10, 20, 50, 100];

export function GoldWallet({ onClose }: { onClose: () => void }) {
  const { toast, authUid, s } = useStore();
  const gold = useMyGold();
  const purchased = gold?.goldCoins ?? 0;       // monedas compradas con dinero
  const gifted = gold?.goldCoinsGifted ?? 0;    // monedas regaladas por la app
  const balance = purchased + gifted;
  const earnings = gold?.giftsReceivedCoins ?? 0;   // ganancias retirables
  const sent = gold?.giftsSentCoins ?? 0;
  const level = donorLevelOf(sent);
  const progress = ((sent % DONOR_COINS_PER_LEVEL) / DONOR_COINS_PER_LEVEL) * 100;
  const [buying, setBuying] = useState<string | null>(null);

  const withdraw = async (usd: number) => {
    const coins = usdToCoins(usd);
    if (earnings < coins) { toast(`Necesitas ${usd} USD en ganancias para este retiro`); return; }
    try {
      const { requestWithdrawalCloud } = await import("./cloud");
      await requestWithdrawalCloud(usd, coins);
      toast("Solicitud de retiro enviada al administrador");
    } catch {
      toast("No se pudo enviar la solicitud");
    }
  };

  // Comprar un paquete de Gold Coins con tarjeta (débito o crédito)
  const buyPack = async (packId: string) => {
    if (!authUid) { toast("Entra con tu cuenta para comprar monedas"); return; }
    setBuying(packId);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId, uid: authUid, email: (s as any).email || "" }),
      });
      const d = await r.json();
      if (d?.url) { window.location.href = d.url; return; }   // pago real: página segura de la pasarela de pagos
      if (d?.demo) {
        // Solo con PAYMENTS_DEMO=1 (modo pruebas del dueño, no cobra dinero)
        const credited = await creditPurchaseCloud({
          sessionId: "demo-" + Date.now() + "-" + Math.floor(Math.random() * 1000000),
          uid: authUid, packId, usd: d.usd, coins: d.coins, demo: true,
        });
        toast(credited ? `Modo pruebas: +${d.coins} Gold Coins` : "Esas monedas ya estaban acreditadas");
        return;
      }
      if (d?.error === "pagos_no_configurados") {
        toast("Los pagos con tarjeta se activan cuando el administrador configure la pasarela de pagos");
        return;
      }
      toast("No se pudo iniciar el pago, intenta de nuevo");
    } catch {
      toast("No se pudo iniciar el pago, revisa tu conexión");
    } finally {
      setBuying(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[145] bg-[var(--bg)] flex flex-col">
      <header className="glass border-b border-line flex items-center gap-3 px-4 py-3">
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10"><Icon name="left" size={20} /></button>
        <h1 className="font-bold">Monedero Gold Coins</h1>
      </header>
      <div className="flex-1 overflow-y-auto max-w-[560px] w-full mx-auto p-4 space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-5 text-center">
          <p className="text-[11px] text-dim">Tu saldo total</p>
          <p className="text-4xl font-extrabold mt-1">{balance} <span className="text-2xl">🪙</span></p>
          <p className="text-xs text-dim mt-1">= {coinsToUsd(balance).toFixed(2)} USD</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="rounded-2xl bg-white/5 border border-line p-3">
              <p className="text-[10px] text-dim">Compradas con dinero</p>
              <p className="font-extrabold text-lg">{purchased} 🪙</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-line p-3">
              <p className="text-[10px] text-dim">Regaladas por Hey U!</p>
              <p className="font-extrabold text-lg">{gifted} 🪙</p>
            </div>
          </div>
          <p className="text-[10px] text-dim mt-2">
            Las monedas <b className="text-ink">regaladas por la app NO se pueden retirar</b> como dinero:
            solo sirven para regalos, stickers y mejoras dentro de Hey U! (así no le generan costo a la plataforma).
          </p>
        </div>

        <div className="rounded-3xl border border-line bg-surface p-5">
          <p className="font-bold text-sm">Comprar Gold Coins con tarjeta</p>
          <p className="text-[11px] text-dim mt-0.5">Débito o crédito · pago seguro con tarjeta · cada moneda vale $0.01 USD</p>
          <div className="grid grid-cols-3 gap-2 mt-3">
            {COIN_PACKS.map((p) => (
              <button key={p.id} onClick={() => buyPack(p.id)} disabled={buying !== null}
                className="rounded-2xl border border-line bg-white/5 px-2 py-3 text-center hover:bg-white/10 active:scale-95 transition disabled:opacity-50">
                <p className="font-extrabold text-sm">{p.coins.toLocaleString("en-US")}</p>
                <p className="text-[10px] text-dim">🪙 monedas</p>
                <p className="text-[11px] font-bold mt-1" style={{ color: "var(--accent)" }}>${p.usd} USD</p>
              </button>
            ))}
          </div>
          {buying && <p className="text-[11px] text-dim mt-2 text-center">Abriendo el pago seguro…</p>}
        </div>

        <div className="rounded-3xl border border-line bg-surface p-5">
          <p className="font-bold text-sm">Nivel de donador: {level}</p>
          <div className="h-2 rounded-full bg-white/10 mt-3 overflow-hidden">
            <div className="h-full grad rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-[11px] text-dim mt-2">
            Has regalado {sent} coins. Al nivel <b>25</b> ({2500} coins) se desbloquea "Crear con IA".
          </p>
        </div>

        <div className="rounded-3xl border border-line bg-surface p-5">
          <p className="font-bold text-sm">Ganancias en directos</p>
          <p className="text-2xl font-extrabold mt-1">{earnings} 🪙 <span className="text-sm font-medium text-dim">({coinsToUsd(earnings).toFixed(2)} USD)</span></p>
          <p className="text-[11px] text-dim mt-1">
            De cada regalo recibes el <b className="text-ink">50%</b> (el otro 50% sostiene la red Hey U!).
            Solo los regalos pagados con monedas <b className="text-ink">compradas</b> se convierten en dinero real;
            si el fan usó monedas regaladas por la app, recibes monedas de uso interno (no retirables).
          </p>
          <div className="grid grid-cols-5 gap-2 mt-3">
            {WITHDRAW_USD.map((usd) => (
              <button key={usd} onClick={() => withdraw(usd)}
                className={`rounded-2xl py-2.5 text-xs font-bold border transition ${earnings >= usdToCoins(usd) ? "grad text-white border-transparent active:scale-95" : "border-line text-dim opacity-60"}`}>
                ${usd}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-dim mt-2">Retiros a tu cuenta bancaria personal: $5, $10, $20, $50 y $100 USD. El administrador procesa cada solicitud.</p>
        </div>
      </div>
    </div>
  );
}
