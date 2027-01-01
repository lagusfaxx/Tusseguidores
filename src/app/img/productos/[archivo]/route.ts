import { dibujarPortada, type NivelDePortada } from "@/lib/portada";
import { PLATFORM_OPTIONS, SERVICE_TYPE_OPTIONS } from "@/lib/labels";

const REDES = new Set(PLATFORM_OPTIONS.map((p) => p.slug));
const TIPOS = new Set(SERVICE_TYPE_OPTIONS.map((t) => t.slug));
const NIVELES = new Set(["economico", "estandar", "premium"]);

/** /img/productos/<red>-<tipo>.svg, con ?n=<nivel> para la variante. */
export async function GET(request: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await params;
  const nombre = archivo.match(/^([a-z0-9-]+)\.svg$/)?.[1];
  if (!nombre) return new Response("No encontrado", { status: 404 });

  // Red y tipo pueden llevar guion ("apple-music-en-vivo"): se busca el corte
  // que deja una red conocida a la izquierda.
  const red = [...REDES].find((slug) => nombre.startsWith(`${slug}-`)) ?? "otros";
  const resto = nombre.slice(red.length + 1);
  const esGenerico = nombre === "generico";
  const tipo = TIPOS.has(resto) ? resto : "otros";
  const n = new URL(request.url).searchParams.get("n") ?? "";

  const svg = esGenerico
    ? dibujarPortada("otros", "seguidores")
    : dibujarPortada(red, tipo, NIVELES.has(n) ? (n as NivelDePortada) : "");

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
