// ============================================================
// HEY U! SHOP — flujo de compra real
// El comprador toca el banner del directo o un producto del
// catálogo: se crea el pedido en Firestore y la plataforma le
// envía POR MENSAJE los detalles de pago (cuenta oficial de
// Hey U!). La plataforma liquida al vendedor menos su comisión
// (5%–40% según nivel) cuando la entrega se confirma.
// ============================================================
"use client";
import { newOrderData, paymentInstructionsText } from "./commerce";
import { createOrderCloud, getChannelDoc, getSalesCount, getUser, currentAuthUid, PLATFORM_UID } from "./cloud";
import { PLATFORM_PAYMENT } from "./firebase-config";
import type { CatalogProduct } from "./types";

// Crea el pedido y entrega los detalles de pago al comprador por mensaje
export async function buyProduct(channelId: string, product: CatalogProduct, qty = 1): Promise<string> {
  const uid = currentAuthUid();
  if (!uid) throw new Error("No hay sesión activa");
  if (product.stock === 0) throw new Error("Producto agotado");

  // Datos del canal (vendedor) y su nivel real de ventas liquidadas
  const ch = await getChannelDoc(channelId);
  const sellerUid = ch?.ownerId ?? "";
  if (!sellerUid) throw new Error("El canal no tiene vendedor");
  const [seller, salesCount] = await Promise.all([getUser(sellerUid), getSalesCount(sellerUid)]);

  const order = newOrderData({
    channelId,
    channelName: ch?.name,
    product,
    qty,
    sellerUid,
    sellerName: seller?.name ?? ch?.ownerName,
    buyerUid: uid,
    salesCount,
  });

  const paymentText = paymentInstructionsText(
    { id: "PEND", total: order.total, productTitle: order.productTitle },
    PLATFORM_PAYMENT,
  );

  const created = await createOrderCloud(order, paymentText);
  return created.id;
}
