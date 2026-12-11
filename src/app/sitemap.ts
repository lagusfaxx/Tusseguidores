import type { MetadataRoute } from "next";
import { all } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** "2026-12-11 15:34:15" (UTC, como lo guarda SQLite) → Date. */
function fecha(sqlite: string | null | undefined): Date | undefined {
  if (!sqlite) return undefined;
  const d = new Date(sqlite.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const PUBLICADOS = `FROM products p
  JOIN provider_services s ON s.service_id = p.provider_service_id
 WHERE p.published = 1 AND p.noindex = 0 AND s.provider_enabled = 1`;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();

  // lastmod tiene que ser la fecha real del último cambio. Con la hora de la
  // petición todas las URL parecían cambiar en cada visita y Google deja de
  // hacerle caso al campo.
  const ultimo = fecha(all<{ m: string }>(`SELECT MAX(p.updated_at) AS m ${PUBLICADOS}`)[0]?.m);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: ultimo, changeFrequency: "daily", priority: 1 },
    { url: `${base}/catalogo`, lastModified: ultimo, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/preguntas-frecuentes`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/terminos`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacidad`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const platforms = all<{ platform: string; m: string }>(
    `SELECT p.platform, MAX(p.updated_at) AS m ${PUBLICADOS} GROUP BY p.platform`,
  ).map((row) => ({
    url: `${base}/${row.platform}`,
    lastModified: fecha(row.m),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const categorias = all<{ platform: string; service_type: string; m: string }>(
    `SELECT p.platform, p.service_type, MAX(p.updated_at) AS m ${PUBLICADOS}
      GROUP BY p.platform, p.service_type`,
  ).map((row) => ({
    // Las páginas de categoría ("/instagram/seguidores") son las que responden
    // a la búsqueda concreta, así que van con más prioridad que la red entera.
    url: `${base}/${row.platform}/${row.service_type}`,
    lastModified: fecha(row.m),
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  // Solo los productos sin nivel. Las variantes económico/estándar/premium
  // declaran su categoría como canónica: meterlas aquí sería pedirle a Google
  // que indexe URL que la misma página le dice que no indexe.
  const products = all<{ slug: string; updated_at: string }>(
    `SELECT p.slug, p.updated_at ${PUBLICADOS} AND p.level = ''`,
  ).map((row) => ({
    url: `${base}/producto/${row.slug}`,
    lastModified: fecha(row.updated_at),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...platforms, ...categorias, ...products];
}
