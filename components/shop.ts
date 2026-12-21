// ============================================================
// HEY U! SHOP — flujo de compra real
// El comprador toca el banner del directo o un producto del
// catálogo: se crea el pedido en Firestore y la plataforma le
// envía POR MENSAJE los detalles de pago (cuenta oficial de
// Hey U!). La plataforma liquida al vendedor menos su comisión
// (5%–40% según nivel) cuando la entrega se confirma.
// ============================================================
"use client";
import { newOrderData } from "./commerce";
import { createOrderCloud, getChannelDoc, getSalesCount, getUser, currentAuthUid, PLATFORM_UID } from "./cloud";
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

  // El texto de pago se construye DENTRO de createOrderCloud con el ID real
  // que Firestore asigna al pedido (antes decía "#PEND" por construirse antes).
  const created = await createOrderCloud(order);
  return created.id;
}
