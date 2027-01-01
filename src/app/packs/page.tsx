import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PackCard } from "@/components/pack-card";
import { PlatformIcon } from "@/components/icons";
import { platformAccent, platformLabel } from "@/lib/labels";
import { packsDisponibles } from "@/lib/packs";
import { breadcrumbLd, buildMetadata, jsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildMetadata({
    title: "Packs de seguidores, me gusta y vistas | TusSeguidores.cl",
    description:
      "Packs para Instagram, TikTok, YouTube y Facebook: seguidores, me gusta y visualizaciones en una sola compra, más baratos que por separado.",
    path: "/packs",
  });
}

export default function PacksPage() {
  const packs = packsDisponibles();
  if (!packs.length) notFound();
  const redes = [...new Set(packs.map((p) => p.platform))];

  return (
    <>
      <SiteHeader />
      <main className="bg-halo">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Packs</h1>
          <p className="mt-3 max-w-xl text-ink-200 sm:text-lg">
            Seguidores, me gusta y vistas en una sola compra. Sale menos que pedirlos por separado.
          </p>

          {redes.map((red) => (
            <section key={red} id={red} className="mt-10 scroll-mt-24">
              <h2 className="flex items-center gap-2.5 text-xl font-bold sm:text-2xl">
                <span style={{ color: platformAccent(red) }}>
                  <PlatformIcon slug={red} className="h-6 w-6" />
                </span>
                {platformLabel(red)}
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {packs.filter((p) => p.platform === red).map((pack) => (
                  <PackCard key={pack.id} pack={pack} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumbLd([{ name: "Inicio", path: "/" }, { name: "Packs", path: "/packs" }]),
        )}
      />
    </>
  );
}
