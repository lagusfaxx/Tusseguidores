import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { BuyBox } from "@/components/buy-box";
import { BarraComprar } from "@/components/barra-comprar";
import { cantidadDePrueba, pruebaDisponible } from "@/lib/prueba";
import { LevelCompare } from "@/components/level-compare";
import { PlatformIcon, CheckIcon, BoltIcon, ShieldIcon } from "@/components/icons";
import {
  getProductBySlug, getPricedTiers, getPlatformServiceTypes, getProductsByPlatform, parseJson,
} from "@/lib/catalog";
import { platformAccent, platformLabel, serviceTypeLabel } from "@/lib/labels";
import {
  formatClp, formatNumber, formatDuration, floorPer1000, minPriceFor, pricingContext,
} from "@/lib/pricing";
import { absoluteUrl, breadcrumbLd, buildMetadata, faqLd, jsonLd } from "@/lib/seo";
import { sanitizeHtml } from "@/lib/utils";
import { routingForProduct } from "@/lib/routing";
import { comparadorDeNiveles, levelLabel } from "@/lib/levels";
import { avisoSinReposicion } from "@/lib/level-defs";
import { getBoolSetting } from "@/lib/settings";
import { necesitaPublicacion } from "@/lib/targets";
import { aggregateRatingLd, productRating } from "@/lib/ratings";
import { Stars } from "@/components/stars";
import { transferenciaDisponible } from "@/lib/transfer";
import type { FaqItem } from "@/lib/types";

type Params = { params: Promise<{ slug: string }> };

/**
 * La copia generada trae un bloque "Qué incluye" con los mismos puntos que ya
 * se muestran arriba en la lista de vistos buenos. Verlos dos veces en la
 * misma pantalla parece un error de armado, así que en la ficha se saca uno.
 */
function sinQueIncluye(html: string, bullets: number): string {
  if (!bullets) return html;
  return html.replace(/<h2>\s*Qué incluye\s*<\/h2>\s*<ul>[\s\S]*?<\/ul>/i, "");
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado" };

  // Económico, estándar y premium de un mismo servicio son la misma página
  // con otro precio: Google las ve como duplicadas, no indexa ninguna y las
  // tres le quitan fuerza a /red/tipo, que es la que debe posicionar esa
  // búsqueda. Las variantes declaran la categoría como canónica y salen del
  // sitemap; siguen abiertas para comprar y para enlazarse.
  const categoria = `/${product.platform}/${product.service_type}`;
  const consolidar =
    Boolean(product.level) &&
    getPlatformServiceTypes().some(
      (c) => c.platform === product.platform && c.service_type === product.service_type,
    );

  return buildMetadata({
    title: product.seo_title || `${product.name} | TusSeguidores.cl`,
    description: product.seo_description || product.short_description,
    keywords: product.seo_keywords,
    image: product.og_image || product.image_url,
    path: `/producto/${product.slug}`,
    canonicalPath: consolidar ? categoria : undefined,
    noindex: product.noindex === 1 || product.published !== 1,
  });
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product || product.published !== 1) notFound();

  const tiers = getPricedTiers(product);
  const ctx = pricingContext();
  const bullets = parseJson<string[]>(product.bullets_json, []);
  const faq = parseJson<FaqItem[]>(product.faq_json, []);

  // Precio efectivo por 1.000 unidades: lo que necesita el widget para
  // calcular cantidades libres con el mismo resultado que el servidor.
  // El piso por 1.000 sube con el nivel: sin eso el económico y el premium
  // chocarían contra el mismo mínimo y las cantidades libres se aplanarían.
  const margin = product.margin_override ?? ctx.marginPercent;
  const minRate = floorPer1000(product.service_type, ctx, product.level, margin);
  const ratePer1000Clp = Math.max(product.rate_usd_per_1000 * ctx.usdClp * (1 + margin / 100), minRate);

  // El pedido se le pide al mejor servicio disponible en el momento de
  // despacharlo, así que la entrega y la garantía que mostramos salen de ese
  // servicio y no del de referencia: lo que promete la ficha es lo que llega.
  const routed = routingForProduct(product, product.rate_usd_per_1000);
  const deliveryLabel = routed
    ? formatDuration(routed.service.avg_minutes) ?? product.delivery_label
    : product.delivery_label;
  const refillDays = routed ? Math.max(routed.service.refill_days, product.refill_days) : product.refill_days;
  const guaranteeText = refillDays >= 9999
    ? "Reposición de por vida si bajan"
    : refillDays > 0
      ? `Reposición gratis por ${refillDays} días`
      : product.guarantee_text || "Reembolso en USDT o BTC si no se entrega";

  // El aviso sale del servicio al que de verdad se va a enrutar el pedido: si
  // hoy el económico está saliendo por uno que sí repone, no corresponde
  // asustar al cliente con algo que no le va a pasar.
  const aviso = avisoSinReposicion(product.level, refillDays);

  const minQty = Math.max(product.min_qty, product.provider_min);
  const maxQty = Math.min(product.max_qty, product.provider_max);
  const cheapest = tiers.length ? tiers.reduce((a, b) => (a.priceClp < b.priceClp ? a : b)) : null;
  const dearest = tiers.length ? tiers.reduce((a, b) => (a.priceClp > b.priceClp ? a : b)) : null;

  // Los otros niveles del mismo servicio, con su precio a la misma cantidad.
  const niveles = comparadorDeNiveles(product);

  const mayorista = getBoolSetting("reseller_enabled", true);
  const rating = productRating(product);

  const related = getProductsByPlatform(product.platform)
    .filter((p) => p.id !== product.id)
    .slice(0, 4);

  /**
   * Bloque con los datos concretos de este producto. Es lo que evita que la
   * ficha de Instagram y la de TikTok sean el mismo texto con otro nombre:
   * los precios, los plazos y la garantía son distintos en cada una y se
   * actualizan solos cuando cambia el catálogo.
   */
  const datos =
    getBoolSetting("auto_seo_text", true) && tiers.length
      ? [
          `<h2>Cuánto cuesta y cuánto demora</h2>`,
          // El pack más chico es el de menor cantidad, no el de menor precio:
          // los primeros suelen empatar en el ticket mínimo de la tienda.
          `<p>El pack más chico son ${formatNumber(tiers[0].quantity)} unidades por ` +
            `${formatClp(tiers[0].priceClp)}, y el más grande ` +
            `${formatNumber(tiers[tiers.length - 1].quantity)} por ` +
            `${formatClp(tiers[tiers.length - 1].priceClp)}. También puedes pedir una cantidad exacta entre ` +
            `${formatNumber(minQty)} y ${formatNumber(maxQty)}: el precio se ajusta solo.</p>`,
          `<p>${deliveryLabel === "Inicio inmediato"
            ? "La entrega empieza apenas se confirma el pago"
            : `El plazo promedio de entrega es de ${deliveryLabel.replace(/^Entrega en ~?/, "")}`}` +
            `, y el pedido se envía al servicio más rápido y con menos caída que tengamos activo ` +
            `en ese momento. ${refillDays >= 9999
              ? "Este pack incluye reposición de por vida: si bajan, los reponemos."
              : refillDays > 0
                ? `Este pack incluye ${refillDays} días de reposición sin costo.`
                : "Si el pedido no se entrega, te devolvemos el dinero."}` +
            `${aviso ? ` ${aviso}` : ""}</p>`,
          // Con niveles publicados, la comparación de precios es contenido
          // propio de esta ficha y no se repite en ninguna otra: es la
          // diferencia entre tres páginas distintas y tres páginas clonadas.
          ...(niveles.length > 1
            ? [
                `<h2>Cuál nivel te conviene</h2>`,
                `<p>Para ${formatNumber(niveles[0].quantity)} unidades, ` +
                  niveles
                    .map(
                      (n) =>
                        `el ${n.label.toLowerCase()} cuesta ${formatClp(n.priceClp)} y ${n.retencion}, ${n.entrega}, ${n.reposicion}`,
                    )
                    .join("; ") +
                  `. Estás viendo el ${levelLabel(product.level).toLowerCase() || "único disponible"}.</p>`,
              ]
            : []),
        ].join("\n")
      : null;

  const fotoPropia = Boolean(product.image_url) && !product.image_url!.startsWith("/img/productos/");

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.seo_description || product.short_description,
    image: [absoluteUrl(product.image_url || "/img/productos/generico.svg")],
    sku: `TS-${product.id}`,
    brand: { "@type": "Brand", name: "TusSeguidores" },
    category: `${platformLabel(product.platform)} / ${serviceTypeLabel(product.service_type)}`,
    ...(rating ? { aggregateRating: aggregateRatingLd(rating) } : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "CLP",
      lowPrice: cheapest?.priceClp ?? 0,
      highPrice: dearest?.priceClp ?? 0,
      offerCount: tiers.length,
      availability: "https://schema.org/InStock",
      url: absoluteUrl(`/producto/${product.slug}`),
      seller: { "@type": "Organization", name: "TusSeguidores" },
    },
  };

  return (
    <>
      <SiteHeader />
      <main className="bg-halo">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
            <Link href="/" className="hover:text-white">Inicio</Link>
            <span>/</span>
            <Link href={`/${product.platform}`} className="hover:text-white">{platformLabel(product.platform)}</Link>
            <span>/</span>
            <span className="text-ink-200">{product.name}</span>
          </nav>

          {/*
            En teléfono el orden del DOM manda: título, formulario de compra y
            recién después el contenido largo. Antes había que bajar casi cuatro
            pantallas para encontrar el botón de pagar.
          */}
          <div className="mt-5 grid gap-8 lg:mt-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-10">
            {/* ------------------------------------------------------- Encabezado */}
            <header className="lg:col-start-1 lg:row-start-1">
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: platformAccent(product.platform) }}>
                <PlatformIcon slug={product.platform} className="h-4 w-4" />
                {platformLabel(product.platform)} · {serviceTypeLabel(product.service_type)}
                {product.level ? (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-ink-200">
                    {levelLabel(product.level)}
                  </span>
                ) : null}
              </div>

              <h1 className="mt-2 text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl lg:text-4xl">
                {product.name}
              </h1>
              <p className="mt-2 max-w-2xl leading-relaxed text-ink-200 lg:mt-3 lg:text-lg">
                {product.short_description}
              </p>
              {rating ? <Stars rating={rating} tamano="md" className="mt-3" /> : null}
            </header>

            {/* ------------------------------------------------------------ Compra */}
            <div id="comprar" className="scroll-mt-28 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24">
              <BuyBox
                productId={product.id}
                tiers={tiers}
                minQty={minQty}
                maxQty={maxQty}
                linkLabel={product.link_label}
                linkPlaceholder={product.link_placeholder}
                linkHelp={product.link_help}
                deliveryLabel={deliveryLabel}
                guaranteeText={guaranteeText}
                ratePer1000Clp={ratePer1000Clp}
                minPriceClp={minPriceFor(ctx, margin)}
                rounding={ctx.rounding}
                orderKind={product.order_kind}
                porPublicacion={necesitaPublicacion(product.service_type, product.order_kind)}
                transferencia={transferenciaDisponible()}
                platform={product.platform}
              />
              {product.service_type === "seguidores" && pruebaDisponible(product.platform) ? (
                <Link
                  href={`/prueba-gratis?red=${product.platform}`}
                  className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/4 px-4 py-3 text-sm font-semibold text-ink-200 transition-colors hover:border-lime-400/50 hover:text-white"
                >
                  <span className="rounded bg-lime-400 px-1.5 py-0.5 text-[11px] font-bold uppercase text-ink-950">Gratis</span>
                  ¿No estás seguro? Prueba con {cantidadDePrueba()} seguidores
                </Link>
              ) : null}
            </div>

            {/* -------------------------------------------------- Contenido largo */}
            <div className="lg:col-start-1 lg:row-start-2">
              {/* Solo con foto subida desde el panel: la portada generada es un
                  color plano y aquí no aporta. */}
              <div className={`relative mb-5 overflow-hidden rounded-2xl border border-white/10 ${fotoPropia ? "" : "hidden"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={product.image_url || "/img/productos/generico.svg"}
                  alt={product.name}
                  width={600}
                  height={400}
                  loading={fotoPropia ? "eager" : "lazy"}
                  className="aspect-[16/6] w-full object-cover sm:aspect-[16/5]"
                />
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-3 text-xs font-semibold sm:p-4">
                  <PlatformIcon slug={product.platform} className="h-4 w-4" />
                  {platformLabel(product.platform)}
                  <span className="text-ink-400">·</span>
                  {serviceTypeLabel(product.service_type)}
                  {product.badge ? (
                    <span className="ml-auto rounded-md bg-ink-950/70 px-2 py-1 text-[10px] uppercase tracking-wide backdrop-blur">
                      {product.badge}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Cuatro datos, no tres: el rango de cantidades es la pregunta
                  que más llega por WhatsApp. */}
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                {[
                  { icon: BoltIcon, label: "Entrega", value: deliveryLabel },
                  { icon: CheckIcon, label: "Calidad", value: product.quality_label },
                  { icon: ShieldIcon, label: "Garantía", value: guaranteeText },
                  {
                    icon: CheckIcon,
                    label: "Cantidad",
                    value: `${formatNumber(minQty)} a ${formatNumber(maxQty)}`,
                  },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="card p-3 sm:p-4">
                    <dt className="flex items-center gap-1.5 text-[11px] text-ink-400 sm:text-xs">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-brand-300" />
                      {label}
                    </dt>
                    <dd className="mt-1 text-[13px] font-semibold leading-snug sm:text-sm">{value}</dd>
                  </div>
                ))}
              </dl>

              {aviso ? (
                <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/8 p-3 text-[13px] leading-relaxed text-amber-200 sm:p-4 sm:text-sm">
                  {aviso}
                </p>
              ) : null}

              {bullets.length ? (
                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {bullets.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-ink-200">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}

              {/*
                En teléfono la descripción se recorta con un "ver más" de puro
                CSS. El texto sigue en el HTML, así que Google lo lee igual;
                lo que se evita es empujar el resto de la página tres pantallas.
              */}
              <div className="mt-8 lg:mt-10">
                <input type="checkbox" id="ver-mas" className="peer sr-only" />
                <article
                  className="prose-ts relative max-h-[22rem] max-w-none overflow-hidden peer-checked:max-h-none after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-24 after:bg-gradient-to-t after:from-ink-950 after:to-transparent peer-checked:after:hidden sm:max-h-none sm:after:hidden"
                  dangerouslySetInnerHTML={{
                    __html: sinQueIncluye(sanitizeHtml(product.description_html), bullets.length) + (datos ?? ""),
                  }}
                />
                <label
                  htmlFor="ver-mas"
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3.5 py-2 text-sm font-semibold text-ink-200 peer-checked:hidden sm:hidden"
                >
                  Leer la descripción completa
                </label>
              </div>

              {/* Puente al panel: quien compra seguido no debería pagar el
                  precio de la tienda, y si no se lo decimos aquí no se entera. */}
              {mayorista ? (
                <aside className="card mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <h2 className="font-bold">¿Compras seguido o revendes?</h2>
                    <p className="mt-1 max-w-lg text-sm text-ink-400">
                      El mismo servicio a precio de mayorista, pagando con saldo.
                    </p>
                  </div>
                  <Link href="/panel" className="btn btn-ghost shrink-0 text-sm">
                    Ver el panel mayorista
                  </Link>
                </aside>
              ) : null}

              <LevelCompare filas={niveles} />

              {/* Tabla de precios: buena para SEO y para comparar de un vistazo */}
              {tiers.length ? (
                <section className="mt-10">
                  <h2 className="text-xl font-bold">Precios</h2>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
                    <table className="w-full text-sm">
                      <thead className="bg-white/5 text-left text-xs uppercase tracking-wide text-ink-400">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Cantidad</th>
                          <th className="px-4 py-3 font-semibold">Precio</th>
                          <th className="hidden px-4 py-3 font-semibold sm:table-cell">Por unidad</th>
                          <th className="px-4 py-3 font-semibold">Entrega</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tiers.map((tier) => (
                          <tr key={tier.id} className="border-t border-white/6">
                            <td className="px-4 py-3 font-semibold">{formatNumber(tier.quantity)}</td>
                            <td className="px-4 py-3 font-bold text-brand-300">{formatClp(tier.priceClp)}</td>
                            <td className="hidden px-4 py-3 text-ink-400 sm:table-cell">
                              ${tier.unitClp.toLocaleString("es-CL", { maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-3 text-ink-400">{deliveryLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              {faq.length ? (
                <section className="mt-10">
                  <h2 className="text-xl font-bold">Preguntas frecuentes</h2>
                  <div className="mt-4 space-y-3">
                    {faq.map((item) => (
                      <details key={item.q} className="card group p-4 [&_summary::-webkit-details-marker]:hidden">
                        <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold">
                          {item.q}
                          <span className="text-brand-300 transition-transform group-open:rotate-45">+</span>
                        </summary>
                        <p className="mt-2.5 text-sm leading-relaxed text-ink-200">{item.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

          </div>

          {related.length ? (
            <section className="mt-12 lg:mt-16">
              <h2 className="text-2xl font-extrabold tracking-tight">
                Más para {platformLabel(product.platform)}
              </h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {related.map((item, i) => (
                  <div key={item.id} className={"h-full " + (i >= 2 ? "hidden sm:block" : "")}>
                    <ProductCard product={item} />
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>
      {cheapest ? (
        <BarraComprar
          ancla="comprar"
          precio={`Desde ${formatClp(cheapest.priceClp)}`}
          detalle={product.name}
        />
      ) : null}
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          productLd,
          breadcrumbLd([
            { name: "Inicio", path: "/" },
            { name: platformLabel(product.platform), path: `/${product.platform}` },
            { name: product.name, path: `/producto/${product.slug}` },
          ]),
          ...(faq.length ? [faqLd(faq)] : []),
        ])}
      />
    </>
  );
}
