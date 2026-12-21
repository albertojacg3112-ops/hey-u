// ============================================================
// API · VERIFICAR EL PAGO DE UNA COMPRA DE GOLD COINS
//
// La página /compra-exitosa (a la que regresa la pasarela después del pago)
// llama aquí con el session_id; este endpoint pregunta a la pasarela si el
// pago quedó pagado y regresa los datos para acreditar las monedas.
// La acreditación en Firestore la hace la app con creditPurchaseCloud.
// ============================================================
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("session_id") || "";
    if (!sessionId) {
      return NextResponse.json({ paid: false, error: "falta_session_id" }, { status: 400 });
    }
    const secret = process.env.STRIPE_SECRET_KEY;
    if (!secret) {
      return NextResponse.json({ paid: false, error: "pagos_no_configurados" }, { status: 400 });
    }

    const res = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${secret}` } },
    );
    const data: any = await res.json();
    const paid = data?.payment_status === "paid";
    return NextResponse.json({
      paid,
      coins: Number(data?.metadata?.coins ?? 0),
      packId: String(data?.metadata?.packId ?? ""),
      uid: String(data?.metadata?.uid ?? data?.client_reference_id ?? ""),
      amountUsd: Number(data?.amount_total ?? 0) / 100,
    });
  } catch {
    return NextResponse.json({ paid: false, error: "error_interno" }, { status: 500 });
  }
}
