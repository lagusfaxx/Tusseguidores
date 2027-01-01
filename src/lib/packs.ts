import "server-only";
import { getPlatformsWithProducts, getPricedTiers, getProductsByPlatform, type ProductWithService } from "./catalog";
import { platformLabel, serviceTypeLabel } from "./labels";
import { levelLabel, levelOrder, type LevelId } from "./level-defs";
import {
  costUsd, formatNumber, minutosDeEntrega, priceCustomQuantity, pricingContext, roundToEnding,
  type PricingContext,
} from "./pricing";
import { pickService } from "./routing";
import { getBoolSetting, getNumberSetting } from "./settings";
import { necesitaPublicacion } from "./targets";

/**
 * Packs: varios servicios de una misma red en una sola compra.
 *
 * Existen para subir el ticket. Casi todos los pedidos son de un solo servicio
 * y muchos quedan en el precio mínimo; el pack junta lo que igual se compra por
 * separado, con un descuento que solo se aplica al llevarlo completo.
 *
 * Aquí solo está la receta (qué tipo, qué nivel y cuánto). Los productos, los
 * precios y el ahorro salen del catálogo en el momento: si cambia el dólar, el
 * margen o el servicio, el pack cambia con ellos. Si falta una de sus partes,
 * el pack deja de ofrecerse en vez de venderse incompleto.
 */

type Receta = { tipo: string; cantidad: number; nivel: LevelId };

type PackDef = {
  platform: string;
  /** Va en la dirección: /packs/instagram-crecimiento. No cambiar. */
  tramo: "inicio" | "crecimiento" | "pro";
  items: Receta[];
};

const NOMBRE_TRAMO = { inicio: "Inicio", crecimiento: "Crecimiento", pro: "Pro" } as const;

const seg = (cantidad: number, nivel: LevelId): Receta => ({ tipo: "seguidores", cantidad, nivel });
const sus = (cantidad: number, nivel: LevelId): Receta => ({ tipo: "suscriptores", cantidad, nivel });
const likes = (cantidad: number, nivel: LevelId): Receta => ({ tipo: "likes", cantidad, nivel });
const vistas = (cantidad: number, nivel: LevelId): Receta => ({ tipo: "vistas", cantidad, nivel });

/** El primer ítem es el principal: manda en el nombre, la garantía y la recompra. */
const PACKS: PackDef[] = [
  ...["instagram", "tiktok"].flatMap((platform): PackDef[] => [
    { platform, tramo: "inicio", items: [seg(500, "estandar"), likes(500, "estandar")] },
    {
      platform, tramo: "crecimiento",
      items: [seg(1000, "premium"), likes(500, "premium"), vistas(2500, "premium")],
    },
    {
      platform, tramo: "pro",
      items: [seg(2500, "premium"), likes(1000, "premium"), vistas(10000, "premium")],
    },
  ]),
  // En YouTube los suscriptores premium valen varias veces más que el resto:
  // un pack con ellos no lo compra nadie.
  {
    platform: "youtube", tramo: "inicio",
    items: [sus(250, "estandar"), likes(250, "estandar"), vistas(2500, "estandar")],
  },
  {
    platform: "youtube", tramo: "crecimiento",
    items: [sus(500, "estandar"), likes(500, "estandar"), vistas(5000, "estandar")],
  },
  {
    platform: "youtube", tramo: "pro",
    items: [sus(1000, "estandar"), likes(1000, "estandar"), vistas(10000, "estandar")],
  },
  { platform: "facebook", tramo: "inicio", items: [seg(500, "estandar"), likes(500, "estandar")] },
  { platform: "facebook", tramo: "crecimiento", items: [seg(1000, "premium"), likes(500, "premium")] },
];

/** Recargo mínimo sobre el costo que un pack no puede perder con el descuento. */
const RECARGO_MINIMO = 1.5;

export type PackItem = {
  product: ProductWithService;
  cantidad: number;
  /** "1.000 seguidores" */
  texto: string;
  nivel: string;
  /** Lo que cuesta esta parte comprada sola. */
  precioClp: number;
  /** Servicio elegido hoy. El definitivo se vuelve a elegir al despachar. */
  servicioId: number;
  costoUsd: number;
  porPublicacion: boolean;
};

export type Pack = {
  id: string;
  platform: string;
  tramo: PackDef["tramo"];
  nombre: string;
  /** "1.000 seguidores + 500 me gusta" */
  resumen: string;
  items: PackItem[];
  popular: boolean;
  /** Suma de las partes compradas por separado, a precio de hoy. */
  separadoClp: number;
  precioClp: number;
  ahorroClp: number;
  pidePerfil: boolean;
  pidePublicacion: boolean;
};

/** El producto del nivel pedido o, si no está publicado, el del nivel más cercano. */
function productoPara(receta: Receta, productos: ProductWithService[]): ProductWithService | null {
  const aptos = productos.filter(
    (p) =>
      p.service_type === receta.tipo && p.order_kind === "default" && !p.variant &&
      receta.cantidad >= Math.max(p.min_qty, p.provider_min) &&
      receta.cantidad <= Math.min(p.max_qty, p.provider_max),
  );
  const distancia = (p: ProductWithService) =>
    p.level ? Math.abs(levelOrder(p.level) - levelOrder(receta.nivel)) : 1;
  return aptos.sort((a, b) => distancia(a) - distancia(b))[0] ?? null;
}

function resolver(def: PackDef, productos: ProductWithService[], ctx: PricingContext, descuento: number): Pack | null {
  const items: PackItem[] = [];
  for (const receta of def.items) {
    const product = productoPara(receta, productos);
    if (!product) return null;
    const ruta = pickService(
      {
        platform: product.platform,
        serviceType: product.service_type,
        quantity: receta.cantidad,
        referenceServiceId: product.provider_service_id,
        referenceRateUsd: product.rate_usd_per_1000,
        maxCostRatio: product.max_cost_ratio,
        variant: product.variant,
        orderKind: product.order_kind,
        promisedMinutes: minutosDeEntrega(product),
      },
      product.auto_select === 1,
    );
    if (!ruta) return null;
    items.push({
      product,
      cantidad: receta.cantidad,
      texto: `${formatNumber(receta.cantidad)} ${serviceTypeLabel(receta.tipo).toLowerCase()}`,
      nivel: levelLabel(product.level),
      precioClp: precioSuelto(product, receta.cantidad, ctx),
      servicioId: ruta.service.service_id,
      costoUsd: costUsd(ruta.service.rate_usd_per_1000, receta.cantidad),
      porPublicacion: necesitaPublicacion(product.service_type, product.order_kind),
    });
  }

  const separadoClp = items.reduce((suma, i) => suma + i.precioClp, 0);
  const costoClp = items.reduce((suma, i) => suma + i.costoUsd, 0) * ctx.usdClp;
  const conDescuento = roundToEnding(separadoClp * (1 - descuento / 100), ctx.rounding);
  const piso = roundToEnding(costoClp * RECARGO_MINIMO, ctx.rounding);
  // Nunca más caro que por separado: ahí el pack no tendría sentido.
  const precioClp = Math.min(separadoClp, Math.max(conDescuento, piso));

  return {
    id: `${def.platform}-${def.tramo}`,
    platform: def.platform,
    tramo: def.tramo,
    nombre: `Pack ${NOMBRE_TRAMO[def.tramo]} ${platformLabel(def.platform)}`,
    resumen: items.map((i) => i.texto).join(" + "),
    items,
    popular: def.tramo === "crecimiento",
    separadoClp,
    precioClp,
    ahorroClp: separadoClp - precioClp,
    pidePerfil: items.some((i) => !i.porPublicacion),
    pidePublicacion: items.some((i) => i.porPublicacion),
  };
}

/** Lo mismo que cobra la ficha por esa cantidad, incluidos los precios a mano. */
function precioSuelto(product: ProductWithService, cantidad: number, ctx: PricingContext): number {
  const pack = product.price_mode === "manual"
    ? getPricedTiers(product).find((t) => t.quantity === cantidad)
    : undefined;
  return pack?.priceClp ?? priceCustomQuantity(cantidad, product, product.rate_usd_per_1000, ctx);
}

function resolverTodos(defs: PackDef[]): Pack[] {
  if (!getBoolSetting("packs_enabled", true)) return [];
  const descuento = Math.min(40, Math.max(0, getNumberSetting("packs_discount_percent", 12)));
  const ctx = pricingContext();
  const porRed = new Map<string, ProductWithService[]>();
  return defs.flatMap((def) => {
    if (!porRed.has(def.platform)) porRed.set(def.platform, getProductsByPlatform(def.platform));
    return resolver(def, porRed.get(def.platform)!, ctx, descuento) ?? [];
  });
}

/** Todos los packs que hoy se pueden entregar completos. */
export function packsDisponibles(): Pack[] {
  return resolverTodos(PACKS);
}

export function packsDeRed(platform: string): Pack[] {
  return resolverTodos(PACKS.filter((p) => p.platform === platform));
}

/** El pack recomendado de cada red, para la portada. */
export function packsDestacados(limite = 3): Pack[] {
  return resolverTodos(PACKS.filter((p) => p.tramo === "crecimiento")).slice(0, limite);
}

export function packPorId(id: string): Pack | undefined {
  return resolverTodos(PACKS.filter((p) => `${p.platform}-${p.tramo}` === id))[0];
}

/** ¿Hay packs para mostrar? Sin calcular precios: el menú sale en cada página. */
export function hayPacks(): boolean {
  return (
    getBoolSetting("packs_enabled", true) &&
    getPlatformsWithProducts().some((r) => PACKS.some((p) => p.platform === r.platform))
  );
}

/**
 * El pack que se le sugiere a quien está mirando una ficha: el recomendado de
 * su red, siempre que incluya ese mismo servicio.
 */
export function packParaProducto(product: ProductWithService): Pack | undefined {
  if (product.order_kind !== "default") return undefined;
  const candidatos = packsDeRed(product.platform).filter((p) =>
    p.items.some((i) => i.product.service_type === product.service_type),
  );
  return candidatos.find((p) => p.popular) ?? candidatos[0];
}
