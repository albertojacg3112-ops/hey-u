// ============================================================
// COMERCIO DE HEY U! — Niveles de vendedor, comisiones y pedidos
// La plataforma cobra al vendedor una comisión del 5% al 40%
// según su nivel (ventas completadas). Los números vivos están
// aquí: cámbialos y toda la app y los documentos legales
// describen la misma escala.
// ============================================================
import type { CatalogProduct, Order, SellerLevel } from "./types";

// Escala oficial de comisiones (MXN). De mayor a menor comisión.
// Nivel 1 (Nuevo)  : 40 % — primeros pasos
// Nivel 2 (Bronce) : 30 % — 5 ventas completadas
// Nivel 3 (Plata)  : 20 % — 15 ventas completadas
// Nivel 4 (Oro)    : 12 % — 40 ventas completadas
// Nivel 5 (Diamante):  5 % — 100 ventas completadas
export const SELLER_LEVELS: { level: number; name: string; commissionPct: number; minSales: number; color: string }[] = [
  { level: 1, name: "Nuevo", commissionPct: 40, minSales: 0, color: "#9d9db6" },
  { level: 2, name: "Bronce", commissionPct: 30, minSales: 5, color: "#cd7f32" },
  { level: 3, name: "Plata", commissionPct: 20, minSales: 15, color: "#c0c0c8" },
  { level: 4, name: "Oro", commissionPct: 12, minSales: 40, color: "#fbbf24" },
  { level: 5, name: "Diamante", commissionPct: 5, minSales: 100, color: "#67e8f9" },
];

export function sellerLevelFor(salesCount: number): SellerLevel {
  const sorted = [...SELLER_LEVELS].sort((a, b) => b.minSales - a.minSales);
  const current = sorted.find((l) => salesCount >= l.minSales) ?? SELLER_LEVELS[0];
  const next = [...SELLER_LEVELS].sort((a, b) => a.minSales - b.minSales).find((l) => l.minSales > salesCount);
  return {
    level: current.level,
    name: current.name,
    commissionPct: current.commissionPct,
    minSales: current.minSales,
    salesCount,
    nextLevelSales: next?.minSales,
  };
}

// Redondeo monetario a 2 decimales (evita flotantes raros)
function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function quoteOrder(product: CatalogProduct, salesCount: number, qty = 1) {
  const level = sellerLevelFor(salesCount);
  const total = r2(product.price * qty);
  const commissionAmount = r2((total * level.commissionPct) / 100);
  const sellerPayout = r2(total - commissionAmount);
  return { level, total, commissionAmount, sellerPayout, commissionPct: level.commissionPct };
}

export function newOrderData(opts: {
  channelId: string; channelName?: string;
  product: CatalogProduct; qty?: number;
  sellerUid: string; sellerName?: string;
  buyerUid: string; salesCount: number;
}): Omit<Order, "id"> {
  const q = quoteOrder(opts.product, opts.salesCount, opts.qty ?? 1);
  return {
    channelId: opts.channelId,
    channelName: opts.channelName,
    productId: opts.product.id,
    productTitle: opts.product.title,
    productImage: opts.product.image,
    qty: opts.qty ?? 1,
    unitPrice: opts.product.price,
    total: q.total,
    commissionPct: q.commissionPct,
    commissionAmount: q.commissionAmount,
    sellerPayout: q.sellerPayout,
    sellerUid: opts.sellerUid,
    sellerName: opts.sellerName,
    sellerLevel: q.level.level,
    buyerUid: opts.buyerUid,
    status: "pendiente_pago",
    createdAt: Date.now(),
  };
}

// Texto de detalles de pago que la plataforma envía por mensaje al comprador
export function paymentInstructionsText(order: { id: string; total: number; productTitle: string }, payment: { bank?: string; account?: string; clabe?: string; oxxoRef?: string; url?: string }): string {
  const lines = [
    `🧾 Pedido #${order.id.slice(0, 8).toUpperCase()} · Hey U! Shop`,
    `Producto: ${order.productTitle}`,
    `Total a pagar: ${money(order.total)} MXN`,
    "",
    "Paga en la cuenta oficial de Hey U! y la plataforma le transfiere al vendedor cuando confirmes la entrega:",
  ];
  if (payment.url) lines.push(`🔗 Pagar en línea: ${payment.url}`);
  if (payment.bank) lines.push(`🏦 Transferencia: ${payment.bank}`);
  if (payment.account) lines.push(`💳 Cuenta: ${payment.account}`);
  if (payment.clabe) lines.push(`🔢 CLABE: ${payment.clabe}`);
  if (payment.oxxoRef) lines.push(`🏪 OXXO — referencia: ${payment.oxxoRef}`);
  lines.push("", "Después de pagar, guarda tu comprobante. Hey U! protege tu dinero hasta que recibes tu pedido.");
  return lines.join("\n");
}

export function money(n: number): string {
  return "$" + n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const ORDER_STATUS_TEXT: Record<string, string> = {
  pendiente_pago: "Pendiente de pago",
  pagado: "Pagado — en preparación",
  enviado: "Enviado",
  entregado: "Entregado",
  liquidado: "Liquidado al vendedor",
  cancelado: "Cancelado",
};
