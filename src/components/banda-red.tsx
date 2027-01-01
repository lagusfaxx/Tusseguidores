import { PlatformIcon } from "./icons";
import { platformAccent } from "@/lib/labels";

/**
 * Encabezado de las páginas de red y de categoría: el título de siempre sobre
 * una banda con el color de la red y su portada al costado.
 */
export function BandaRed({
  red,
  tipo,
  children,
}: {
  red: string;
  tipo: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="banda-red relative mt-5 overflow-hidden rounded-2xl border border-white/10 sm:rounded-3xl"
      style={{ "--red": platformAccent(red) } as React.CSSProperties}
    >
      <div className="relative z-10 flex items-start gap-3 p-4 sm:gap-4 sm:p-8 md:min-h-48 md:max-w-[68%] md:items-center">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-[var(--red)] sm:h-14 sm:w-14 sm:rounded-2xl">
          <PlatformIcon slug={red} className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div>{children}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/img/productos/${red}-${tipo}.svg`}
        alt=""
        width={600}
        height={400}
        decoding="async"
        className="banda-red-arte pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[36%] object-cover md:block"
      />
    </div>
  );
}
