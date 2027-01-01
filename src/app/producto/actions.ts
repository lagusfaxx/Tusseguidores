"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  applyCoupon, createOrder, createPackOrder, logEvent, motivoCupon, type CreateOrderResult,
} from "@/lib/orders";
import { notificarPedidoNuevo, notificarTransferenciaPendiente } from "@/lib/notify";
import { getBoolSetting } from "@/lib/settings";
import { getProductById } from "@/lib/catalog";
import { transferenciaDisponible } from "@/lib/transfer";
import { isValidEmail } from "@/lib/utils";
import { separarDestinos } from "@/lib/targets";
import { abrirPagoFlow } from "@/lib/checkout";

export type CheckoutState = { error?: string };

export type CuponRevisado = { ok: true; code: string; discountClp: number } | { ok: false; error: string };

/**
 * Revisa un cupón contra el total que el cliente tiene en pantalla, para
 * mostrarle el descuento antes de pagar. El pedido lo vuelve a calcular.
 */
export async function revisarCupon(code: string, amountClp: number): Promise<CuponRevisado> {
  const codigo = String(code).slice(0, 40);
  const monto = Math.max(0, Math.round(Number(amountClp) || 0));
  const cupon = applyCoupon(codigo, monto);
  if (!cupon) return { ok: false, error: motivoCupon(codigo, monto) };
  return { ok: true, code: cupon.code, discountClp: cupon.discountClp };
}

export async function startCheckout(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  if (!getBoolSetting("orders_enabled", true)) {
    return { error: "La tienda no está recibiendo pedidos en este momento. Vuelve a intentarlo más tarde." };
  }

  const quantity = Number(formData.get("quantity"));
  const rawLink = String(formData.get("link") ?? "");
  // Repartido entre publicaciones: un enlace por línea. La validación de qué
  // sirve como destino está en createOrder, que es por donde entran también
  // los pedidos del panel mayorista.
  const rawLinks = separarDestinos(String(formData.get("links") ?? ""));
  const product = getProductById(Number(formData.get("productId")));
  if (!product) return { error: "El producto ya no está disponible." };
  if (!rawLink.trim() && !rawLinks.length) return { error: "Falta el enlace o usuario de destino." };

  const datos = await datosDeCompra(formData);
  if ("error" in datos) return datos;

  return irAPagar(
    createOrder({
      ...datos,
      productId: product.id,
      quantity,
      link: rawLink,
      links: rawLinks,
      comments: String(formData.get("comments") ?? ""),
    }),
  );
}

/** Compra de un pack: mismo pago y mismo seguimiento que un pedido normal. */
export async function comprarPack(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (!getBoolSetting("orders_enabled", true)) {
    return { error: "La tienda no está recibiendo pedidos en este momento. Vuelve a intentarlo más tarde." };
  }
  const datos = await datosDeCompra(formData);
  if ("error" in datos) return datos;

  return irAPagar(
    createPackOrder({
      ...datos,
      packId: String(formData.get("packId") ?? ""),
      perfil: String(formData.get("perfil") ?? ""),
      publicacion: String(formData.get("publicacion") ?? ""),
    }),
  );
}

/** Lo que piden todas las compras: correo, cupón y medio de pago. */
async function datosDeCompra(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  if (!isValidEmail(email)) {
    return { error: "Revisa tu correo: lo necesitamos para enviarte el comprobante." };
  }
  // El botón que se apretó decide el camino.
  const metodo: "flow" | "transferencia" =
    String(formData.get("metodo") ?? "flow") === "transferencia" ? "transferencia" : "flow";
  if (metodo === "transferencia" && !transferenciaDisponible()) {
    return { error: "El pago por transferencia no está disponible ahora. Usa Webpay." };
  }
  const headerList = await headers();
  return {
    email,
    phone: String(formData.get("phone") ?? ""),
    couponCode: String(formData.get("coupon") ?? ""),
    paymentProvider: metodo,
    ip: headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined,
  };
}

/** Con el pedido guardado: a Webpay, o a los datos de la transferencia. */
async function irAPagar(created: CreateOrderResult): Promise<CheckoutState> {
  if (!created.ok) return { error: created.error };

  const order = created.order;
  const metodo = order.payment_provider;

  // Solo se avisa de los pedidos por transferencia, que esperan que alguien
  // revise la cuenta. Los de Webpay avisan cuando se pagan: avisar al abrir el
  // pago llenaba la bandeja de compras que nunca se concretaron.
  if (metodo === "transferencia" && !created.reutilizado) {
    after(async () => {
      await notificarPedidoNuevo(order);
    });
  }

  if (metodo === "transferencia") {
    // No se cobra nada acá: el pedido espera a que el dueño vea la plata.
    logEvent(order.id, "info", "Esperando la transferencia del cliente.");
    // Los datos de la cuenta también por correo: el cliente los necesita
    // cuando abra el banco, que casi nunca es en esta misma pestaña.
    await notificarTransferenciaPendiente(order);
    redirect(`/pedido/${order.code}?estado=transferencia`);
  }

  const url = await abrirPagoFlow(order);
  if ("error" in url) return url;
  redirect(url.url);
}
