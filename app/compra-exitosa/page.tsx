"use client";
// ============================================================
// PÁGINA DE RETORNO de la pasarela de pagos después de un pago exitoso.
// Verifica el pago con el servidor y acredita los Gold Coins
// en la cuenta del usuario (una sola vez por sesión de pago).
// ============================================================
import { useEffect, useRef, useState } from "react";
import { creditPurchaseCloud } from "../../components/cloud";

type Estado = "procesando" | "ok" | "ya" | "pendiente" | "error";

export default function CompraExitosa() {
  const [estado, setEstado] = useState<Estado>("procesando");
  const [coins, setCoins] = useState(0);
  const hecho = useRef(false);

  useEffect(() => {
    if (hecho.current) return;
    hecho.current = true;
    (async () => {
      try {
        const q = new URLSearchParams(window.location.search);
        const sessionId = q.get("session_id") || "";
        if (!sessionId) { setEstado("error"); return; }
        const r = await fetch(`/api/verify-session?session_id=${encodeURIComponent(sessionId)}`);
        const d = await r.json();
        if (!d?.paid || !d?.uid) { setEstado("pendiente"); return; }
        setCoins(Number(d.coins) || 0);
        const credited = await creditPurchaseCloud({
          sessionId,
          uid: d.uid,
          packId: d.packId || "",
          usd: Number(d.amountUsd) || 0,
          coins: Number(d.coins) || 0,
          name: "",
        });
        setEstado(credited ? "ok" : "ya");
      } catch {
        setEstado("error");
      }
    })();
  }, []);

  const titulo: Record<Estado, string> = {
    procesando: "Procesando tu compra…",
    ok: "¡Compra exitosa!",
    ya: "¡Ya habías recibido estas monedas!",
    pendiente: "Tu pago está en proceso",
    error: "No pudimos verificar el pago",
  };
  const detalle: Record<Estado, string> = {
    procesando: "Estamos confirmando tu pago con el banco…",
    ok: `Recibiste ${coins.toLocaleString("en-US")} Gold Coins en tu Monedero.`,
    ya: "Las monedas de esta compra ya estaban acreditadas en tu Monedero.",
    pendiente: "Cuando el banco confirme el pago, tus monedas aparecerán automáticamente. Si no aparecen en unos minutos, avísale al administrador.",
    error: "Hubo un problema verificando tu pago. Si ya te cobraron, avísale al administrador con el comprobante.",
  };

  return (
    <div className="fixed inset-0 bg-[var(--bg)] grid place-items-center px-6 text-center">
      <div className="max-w-[420px] w-full rounded-3xl border border-line bg-surface p-8">
        <p className="text-5xl mb-3">{estado === "ok" || estado === "ya" ? "🪙" : estado === "procesando" ? "⏳" : "⚠️"}</p>
        <h1 className="font-extrabold text-xl">{titulo[estado]}</h1>
        <p className="text-sm text-dim mt-2">{detalle[estado]}</p>
        <a href="/" className="grad block w-full text-white font-bold rounded-2xl py-3.5 mt-6 text-sm">
          Abrir Hey U!
        </a>
      </div>
    </div>
  );
}
