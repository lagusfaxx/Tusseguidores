import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PackBox } from "@/components/pack-box";
import { PlatformIcon } from "@/components/icons";
import { platformAccent, platformLabel } from "@/lib/labels";
import { packPorId, packsDeRed } from "@/lib/packs";
import { formatClp } from "@/lib/pricing";
import { portadaDe } from "@/lib/portada-url";
import { buildMetadata } from "@/lib/seo";
import { transferenciaDisponible } from "@/lib/transfer";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/**
 * Fuera del índice a propósito: repite lo de las fichas y competiría con ellas
 * en Google. La que se indexa es /packs.
 */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const pack = packPorId((await params).id);
  if (!pack) return { title: "Pack no encontrado" };
  return buildMetadata({
    title: `${pack.nombre} | TusSeguidores.cl`,
    description: `${pack.resumen} para ${platformLabel(pack.platform)}.`,
    path: `/packs/${pack.id}`,
    noindex: true,
  });
}

const ES_VIDEO: Record<string, string> = {
  instagram: "Enlace del reel",
  tiktok: "Enlace del video",
  youtube: "Enlace del video",
  facebook: "Enlace del video",
};

export default async function PackPage({ params }: Params) {
  const pack = packPorId((await params).id);
  if (!pack) notFound();

  const tramos = packsDeRed(pack.platform);
  const delPerfil = pack.items.find((i) => !i.porPublicacion);
  const dePublicacion = pack.items.filter((i) => i.porPublicacion);
  const llevaVistas = dePublicacion.some((i) => i.product.service_type === "vistas");

  return (
    <>
      <SiteHeader />
      <main className="bg-halo">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
            <Link href="/" className="hover:text-white">Inicio</Link>
            <span>/</span>
            <Link href="/packs" className="hover:text-white">Packs</Link>
            <span>/</span>
            <span className="text-ink-200">{pack.nombre}</span>
          </nav>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-10">
            <div>
              <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <span style={{ color: platformAccent(pack.platform) }}>
                  <PlatformIcon slug={pack.platform} className="h-8 w-8" />
                </span>
                {pack.nombre}
              </h1>

              {tramos.length > 1 ? (
                <nav aria-label="Tamaño del pack" className="mt-5 grid grid-flow-col auto-cols-fr gap-2">
                  {tramos.map((t) => {
                    const actual = t.id === pack.id;
                    return (
                      <Link
                        key={t.id}
                        href={`/packs/${t.id}`}
                        scroll={false}
                        aria-current={actual ? "page" : undefined}
                        className={`rounded-xl border px-3 py-2.5 transition-colors ${
                          actual
                            ? "border-lime-400 bg-lime-400/10"
                            : "border-white/10 bg-white/4 hover:border-white/25"
                        }`}
                      >
                        <span className="block text-sm font-bold">
                          {t.nombre.replace(/^Pack /, "").replace(` ${platformLabel(t.platform)}`, "")}
                        </span>
                        <span className="block text-sm text-ink-300">{formatClp(t.precioClp)}</span>
                      </Link>
                    );
                  })}
                </nav>
              ) : null}

              <ul className="card mt-4 divide-y divide-white/8">
                {pack.items.map((item) => (
                  <li key={item.product.id} className="flex items-center gap-4 p-3 sm:p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={portadaDe(item.product)}
                      alt=""
                      width={300}
                      height={200}
                      className="h-14 w-20 shrink-0 rounded-lg object-cover sm:h-16 sm:w-24"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug sm:text-lg">{item.texto}</p>
                      <p className="mt-0.5 text-xs text-ink-400 sm:text-sm">
                        {[
                          item.nivel,
                          item.porPublicacion ? "a tu publicación" : "a tu cuenta",
                          item.product.refill_days >= 9999
                            ? "reposición de por vida"
                            : item.product.refill_days > 0
                              ? `reposición ${item.product.refill_days} días`
                              : item.porPublicacion ? "" : "sin reposición",
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm text-ink-400">{formatClp(item.precioClp)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:sticky lg:top-24">
              <PackBox
                key={pack.id}
                packId={pack.id}
                platform={pack.platform}
                precioClp={pack.precioClp}
                separadoClp={pack.separadoClp}
                ahorroClp={pack.ahorroClp}
                perfil={
                  delPerfil
                    ? { label: delPerfil.product.link_label, placeholder: delPerfil.product.link_placeholder }
                    : null
                }
                publicacion={
                  dePublicacion.length
                    ? {
                        label: llevaVistas
                          ? ES_VIDEO[pack.platform] ?? "Enlace del video"
                          : dePublicacion[0].product.link_label,
                        placeholder: pack.platform === "instagram" && llevaVistas
                          ? "https://instagram.com/reel/xxxxx"
                          : dePublicacion[0].product.link_placeholder,
                        ayuda: `Ahí llegan ${dePublicacion.map((i) => i.texto).join(" y ")}.`,
                      }
                    : null
                }
                transferencia={transferenciaDisponible()}
              />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
