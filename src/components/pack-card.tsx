import Link from "next/link";
import type { Pack } from "@/lib/packs";
import { platformAccent } from "@/lib/labels";
import { formatClp } from "@/lib/pricing";
import { portadaDe } from "@/lib/portada-url";
import { ArrowIcon, CheckIcon, PlatformIcon } from "./icons";

/** Las portadas de lo que trae el pack, una al lado de la otra. */
export function PortadasPack({ pack, className = "" }: { pack: Pack; className?: string }) {
  return (
    <div className={`flex gap-0.5 overflow-hidden ${className}`}>
      {pack.items.map((item) => (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={item.product.id}
          src={portadaDe(item.product)}
          alt=""
          width={300}
          height={200}
          loading="lazy"
          decoding="async"
          className="h-full min-w-0 flex-1 object-cover"
        />
      ))}
    </div>
  );
}

function Precio({ pack }: { pack: Pack }) {
  return (
    <div>
      {pack.ahorroClp > 0 ? (
        <span className="block text-xs text-ink-400 line-through">{formatClp(pack.separadoClp)}</span>
      ) : null}
      <span className="font-display text-2xl font-extrabold leading-tight text-white">
        {formatClp(pack.precioClp)}
      </span>
    </div>
  );
}

/**
 * Tarjeta de un pack. El nombre va en un párrafo y no en un encabezado: se
 * muestra dentro de páginas que ya tienen su estructura de títulos.
 */
export function PackCard({ pack, conRed = false }: { pack: Pack; conRed?: boolean }) {
  return (
    <Link
      href={`/packs/${pack.id}`}
      prefetch={false}
      className={`card card-hover group relative flex h-full flex-col overflow-hidden ${
        pack.popular && !conRed ? "border-lime-400/50" : ""
      }`}
    >
      <PortadasPack pack={pack} className="hidden h-28 sm:flex" />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 font-bold text-white">
            <span className="shrink-0" style={{ color: platformAccent(pack.platform) }}>
              <PlatformIcon slug={pack.platform} className="h-4 w-4" />
            </span>
            <span className="truncate">{pack.nombre}</span>
          </p>
          {pack.ahorroClp > 0 ? (
            <span className="shrink-0 rounded-md bg-lime-400 px-1.5 py-0.5 text-[11px] font-bold text-ink-950">
              −{formatClp(pack.ahorroClp)}
            </span>
          ) : null}
        </div>

        <ul className="mb-4 mt-3 space-y-1.5 text-sm text-ink-200">
          {pack.items.map((item) => (
            <li key={item.product.id} className="flex items-center gap-2">
              <CheckIcon className="h-4 w-4 shrink-0 text-lime-400" />
              {item.texto}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/8 pt-3.5">
          <Precio pack={pack} />
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 py-1.5 text-[13px] font-semibold text-white transition-colors group-hover:border-lime-400 group-hover:bg-lime-400 group-hover:text-ink-950">
            Ver pack
            <ArrowIcon />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Una línea bajo el formulario de la ficha: lo mismo, pero con lo demás. */
export function PackSugerido({ pack }: { pack: Pack }) {
  return (
    <Link
      href={`/packs/${pack.id}`}
      prefetch={false}
      className="card card-hover group mt-3 flex items-center gap-3 p-3"
    >
      <PortadasPack pack={pack} className="h-14 w-24 shrink-0 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-white">{pack.nombre}</span>
        <span className="mt-0.5 block text-xs leading-snug text-ink-400">{pack.resumen}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-bold text-white">{formatClp(pack.precioClp)}</span>
        {pack.ahorroClp > 0 ? (
          <span className="block text-[11px] font-semibold text-lime-400">
            ahorras {formatClp(pack.ahorroClp)}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
