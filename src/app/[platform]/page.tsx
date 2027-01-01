import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PackCard } from "@/components/pack-card";
import { ProductCard } from "@/components/product-card";
import { packsDeRed } from "@/lib/packs";
import { BandaRed } from "@/components/banda-red";
import { getPlatformsWithProducts, getProductsByPlatform, groupByServiceType } from "@/lib/catalog";
import { platformLabel, serviceTypeLabel } from "@/lib/labels";
import { breadcrumbLd, buildMetadata, faqLd, jsonLd } from "@/lib/seo";
import { textoDeRed } from "@/lib/seo-text";
import { getSetting, getBoolSetting } from "@/lib/settings";
import { sanitizeHtml } from "@/lib/utils";
import { LeerMas } from "@/components/leer-mas";

type Params = { params: Promise<{ platform: string }> };

/** Textos de portada por red. Se usan en el <h1> y en la meta description. */
const INTRO: Record<string, string> = {
  instagram: "Seguidores, me gusta, visualizaciones y guardados para Instagram, con entrega automática y sin pedirte la contraseña.",
  tiktok: "Seguidores, me gusta y visualizaciones para TikTok. Elige tu pack, pega el enlace y listo.",
  youtube: "Suscriptores, visualizaciones y me gusta para tu canal de YouTube, con entrega gradual y segura.",
  facebook: "Seguidores, reacciones y visualizaciones para tu página o perfil de Facebook.",
  twitter: "Seguidores, me gusta y visualizaciones para tu cuenta de X (antes Twitter).",
  telegram: "Miembros, vistas y reacciones para tus canales y grupos de Telegram.",
  whatsapp: "Miembros y reacciones para tus canales de WhatsApp.",
  spotify: "Reproducciones y seguidores para tu perfil de artista en Spotify.",
  twitch: "Seguidores y espectadores para tu canal de Twitch.",
  threads: "Seguidores para tu perfil de Threads.",
  linkedin: "Seguidores para tu perfil o página de empresa en LinkedIn.",
};

/** Tarjetas que se ven de entrada en cada categoría; el resto va plegado. */
const VISIBLES_POR_CATEGORIA = 8;

function known(platform: string): boolean {
  return getPlatformsWithProducts().some((p) => p.platform === platform);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { platform } = await params;
  if (!known(platform)) return { title: "Página no encontrada" };
  const label = platformLabel(platform);
  return buildMetadata({
    title: `Comprar seguidores ${label} en Chile | TusSeguidores.cl`,
    description:
      INTRO[platform] ??
      `Compra seguidores, me gusta y visualizaciones para ${label} en Chile. Entrega automática, precios en pesos y pago seguro.`,
    keywords: `comprar seguidores ${label.toLowerCase()}, ${label.toLowerCase()} chile, likes ${label.toLowerCase()}, seguidores ${label.toLowerCase()} baratos`,
    path: `/${platform}`,
  });
}

export default async function PlatformPage({ params }: Params) {
  const { platform } = await params;
  if (!known(platform)) notFound();

  const products = getProductsByPlatform(platform);
  const label = platformLabel(platform);

  // Texto SEO: el que hayas escrito a mano para esta red manda; si no, se
  // genera con los precios y tiempos reales de la tienda.
  const manual = getSetting(`seo_text_${platform}`, "");
  const generado = getBoolSetting("auto_seo_text", true) ? textoDeRed(platform) : null;
  const cuerpoSeo = manual ? sanitizeHtml(manual) : generado?.html ?? null;
  const faqSeo = manual ? [] : generado?.faq ?? [];

  // Agrupamos por tipo de servicio para que la página no sea una lista plana.
  // El orden lo pone la tienda (seguidores primero, no lo que devuelva la base)
  // y dentro de cada categoría los productos van por nivel y precio.
  const grupos = groupByServiceType(products);
  // En teléfono solo se ve el recomendado: los servicios no pueden quedar
  // tres tarjetas más abajo.
  const packs = packsDeRed(platform);

  return (
    <>
      <SiteHeader />
      <main className="bg-halo">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <nav aria-label="Ruta de navegación" className="flex items-center gap-1.5 text-xs text-ink-400">
            <Link href="/" className="hover:text-white">Inicio</Link>
            <span>/</span>
            <span className="text-ink-200">{label}</span>
          </nav>

          <BandaRed red={platform} tipo={grupos[0]?.serviceType ?? "seguidores"}>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
                Comprar seguidores {label}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-200 sm:text-base">
                {INTRO[platform] ?? `Servicios para ${label} con entrega automática y precios en pesos chilenos.`}
              </p>
          </BandaRed>

          {grupos.length > 1 ? (
            <nav aria-label="Categorías" className="mt-6 flex flex-wrap gap-2">
              {grupos.map(({ serviceType, items }) => (
                <a
                  key={serviceType}
                  href={`#${serviceType}`}
                  className="rounded-full border border-white/12 bg-white/5 px-3.5 py-1.5 text-sm text-ink-200 transition-colors hover:border-brand-400/50 hover:text-white"
                >
                  {serviceTypeLabel(serviceType)}
                  <span className="ml-1.5 text-xs text-ink-400">{items.length}</span>
                </a>
              ))}
            </nav>
          ) : null}

          {packs.length ? (
            <section aria-label={`Packs para ${label}`} className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {packs.map((pack) => (
                <div key={pack.id} className={pack.popular ? "" : "hidden sm:block"}>
                  <PackCard pack={pack} />
                </div>
              ))}
            </section>
          ) : null}

          {grupos.map(({ serviceType, items }) => {
            // Una categoría con veinte tarjetas seguidas es media pantalla de
            // scroll antes de llegar a la siguiente: mostramos las primeras y
            // el resto queda detrás de un botón (sin JavaScript, así Google
            // sigue viendo todos los productos en el HTML).
            const visibles = items.slice(0, VISIBLES_POR_CATEGORIA);
            const resto = items.slice(VISIBLES_POR_CATEGORIA);
            const enFila = items.length < 3;
            return (
              <section key={serviceType} id={serviceType} className="mt-9 scroll-mt-24 lg:mt-12">
                <div className="flex items-end justify-between gap-4">
                  {/* El título enlaza a la página propia de la categoría
                      ("/instagram/seguidores"): es la que responde a la
                      búsqueda concreta y necesita enlaces desde el sitio. */}
                  <h2 className="text-lg font-bold sm:text-xl">
                    <Link href={`/${platform}/${serviceType}`} className="hover:text-brand-300">
                      {serviceTypeLabel(serviceType)} para {label}
                    </Link>
                  </h2>
                  <Link
                    href={`/${platform}/${serviceType}`}
                    className="shrink-0 text-xs text-ink-400 hover:text-white"
                  >
                    Ver {items.length > 1 ? `las ${items.length} opciones` : "la categoría"}
                  </Link>
                </div>
                {/* Con uno o dos productos la grilla de cuatro deja la fila casi
                    vacía: ahí las tarjetas van en fila ancha. */}
                {enFila ? (
                  <div className="mt-4 space-y-3 sm:mt-5">
                    {visibles.map((product) => (
                      <ProductCard key={product.id} product={product} fila />
                    ))}
                  </div>
                ) : (
                  <div className={`mt-4 grid gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-5 ${items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
                    {visibles.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                )}
                {resto.length ? (
                  <>
                    <input type="checkbox" id={`mas-${serviceType}`} className="peer sr-only" />
                    <div className="mt-3 hidden gap-3 peer-checked:grid sm:mt-5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                      {resto.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                    <label
                      htmlFor={`mas-${serviceType}`}
                      className="mt-4 flex cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/4 px-4 py-2.5 text-sm font-semibold text-ink-200 transition-colors hover:border-brand-400/50 hover:text-white peer-checked:hidden"
                    >
                      Ver las otras {resto.length} opciones de {serviceTypeLabel(serviceType).toLowerCase()}
                    </label>
                  </>
                ) : null}
              </section>
            );
          })}

          {cuerpoSeo ? (
            <section className="mt-12 border-t border-white/8 pt-10 lg:mt-16 lg:pt-12">
              <LeerMas id="seo-red" alto="20rem" etiqueta={`Leer más sobre ${label}`}>
                <div className="prose-ts max-w-3xl" dangerouslySetInnerHTML={{ __html: cuerpoSeo }} />
              </LeerMas>
            </section>
          ) : null}

          {faqSeo.length ? (
            <section className="mt-12 max-w-3xl">
              <h2 className="text-xl font-bold">Preguntas sobre {label}</h2>
              <div className="mt-5 divide-y divide-white/8 border-y border-white/8">
                {faqSeo.map((item) => (
                  <details key={item.q} className="group py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold">
                      {item.q}
                      <span className="shrink-0 text-lg leading-none text-ink-400 transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-200">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {products.length === 0 ? (
            <p className="mt-10 rounded-xl border border-white/10 bg-white/4 p-6 text-ink-400">
              Todavía no hay productos publicados para {label}.
            </p>
          ) : null}
        </div>
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          breadcrumbLd([
            { name: "Inicio", path: "/" },
            { name: label, path: `/${platform}` },
          ]),
          ...(faqSeo.length ? [faqLd(faqSeo)] : []),
        ])}
      />
    </>
  );
}
