// ============================================================
// API · COMPRAR GOLD COINS CON TARJETA (débito o crédito)
//
// Crea la sesión de pago en la pasarela (Checkout). La pasarela cobra la tarjeta
// (acepta débito, crédito, Apple Pay y Google Pay) y regresa a la app.
//
// Para pagos REALES el administrador debe poner su llave:
//   Vercel → Settings → Environment Variables → STRIPE_SECRET_KEY
//
// Mientras no haya llave:
//   • PAYMENTS_DEMO=1 → modo pruebas local (no usar en producción).
//   • Sin nada → responde "pagos_no_configurados" y la app avisa al usuario.
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Paquetes oficiales: cada moneda vale $0.01 USD (100 monedas = $1 USD)
const PACKS: Record<string, { usd: number; coins: number }> = {
  p10:  { usd: 10,  coins: 1000 },
  p15:  { usd: 15,  coins: 1500 },
  p20:  { usd: 20,  coins: 2000 },
  p30:  { usd: 30,  coins: 3000 },
  p50:  { usd: 50,  coins: 5000 },
  p70:  { usd: 70,  coins: 7000 },
  p100: { usd: 100, coins: 10000 },
  p150: { usd: 150, coins: 15000 },
  p200: { usd: 200, coins: 20000 },
  p250: { usd: 250, coins: 25000 },
  p300: { usd: 300, coins: 30000 },
  p500: { usd: 500, coins: 50000 },
};

const STRIPE_API = "https://api.stripe.com/v1/checkout/sessions";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({} as any));
    const packId = String(body.packId || "");
    const uid = String(body.uid || "");
    const pack = PACKS[packId];
    if (!pack || !uid) {
      return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
    }

    const origin = new URL(req.url).origin;
    const secret = process.env.STRIPE_SECRET_KEY;

    // Sin llave de la pasarela todavía
    if (!secret) {
      if (process.env.PAYMENTS_DEMO === "1") {
        // Modo pruebas: acredita directo para poder verificar la app end-to-end
        return NextResponse.json({ demo: true, coins: pack.coins, usd: pack.usd });
      }
      return NextResponse.json({ error: "pagos_no_configurados" }, { status: 400 });
    }

    // Pago real con Checkout (página segura de la pasarela)
    const params = new URLSearchParams();
    params.set("mode", "payment");
    params.set("success_url", `${origin}/compra-exitosa?session_id={CHECKOUT_SESSION_ID}`);
    params.set("cancel_url", `${origin}/?compra=cancelada`);
    params.set("client_reference_id", uid);
    params.set("metadata[uid]", uid);
    params.set("metadata[packId]", packId);
    params.set("metadata[coins]", String(pack.coins));
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "usd");
    params.set("line_items[0][price_data][unit_amount]", String(pack.usd * 100));
    params.set("line_items[0][price_data][product_data][name]", `${pack.coins.toLocaleString("en-US")} Gold Coins — Hey U!`);
    params.set("line_items[0][price_data][product_data][description]", "Monedas internas de Hey U! · $0.01 USD por moneda");
    const email = String(body.email || "");
    if (email) params.set("customer_email", email);

    const res = await fetch(STRIPE_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    const data: any = await res.json();
    if (!res.ok || !data?.url) {
      return NextResponse.json(
        { error: "stripe_error", detail: data?.error?.message ?? "" },
        { status: 502 },
      );
    }
    return NextResponse.json({ url: data.url });
  } catch {
    return NextResponse.json({ error: "error_interno" }, { status: 500 });
  }
}
