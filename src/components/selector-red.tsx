"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowIcon, PlatformIcon } from "./icons";

export type RedDelSelector = {
  slug: string;
  label: string;
  color: string;
  total: number;
  items: { slug: string; imagen: string; name: string; price: string; entrega: string }[];
};

/** Portada: red → servicio → ficha, en dos toques. */
export function SelectorRed({ redes }: { redes: RedDelSelector[] }) {
  const [activa, setActiva] = useState(redes[0]?.slug ?? "");
  const red = redes.find((r) => r.slug === activa) ?? redes[0];
  if (!red) return null;

  return (
    <div className="card overflow-hidden" style={{ "--red": red.color } as React.CSSProperties}>
      <div
        role="tablist"
        aria-label="Red social"
        className="flex gap-1.5 overflow-x-auto border-b border-white/8 p-3 [scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden lg:[scrollbar-color:#322f4b_transparent] lg:[scrollbar-width:thin]"
      >
        {redes.map((r) => {
          const on = r.slug === red.slug;
          return (
            <button
              key={r.slug}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActiva(r.slug)}
              className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                on
                  ? "border-[var(--red)] bg-white/8 text-white"
                  : "border-transparent text-ink-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span style={{ color: r.color }}>
                <PlatformIcon slug={r.slug} className="h-4 w-4" />
              </span>
              {r.label}
            </button>
          );
        })}
      </div>

      <ul className="sm:grid sm:grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] sm:gap-3 sm:p-3">
        {red.items.map((item) => (
          <li key={item.slug} className="border-b border-white/6 last:border-b-0 sm:max-w-[22rem] sm:border-b-0">
            <Link
              href={`/producto/${item.slug}`}
              className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-white/5 sm:h-full sm:flex-col sm:items-stretch sm:gap-0 sm:overflow-hidden sm:rounded-xl sm:border sm:border-white/8 sm:bg-white/3 sm:p-0 sm:hover:border-[var(--red)]"
              prefetch={false}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imagen}
                alt=""
                width={600}
                height={400}
                decoding="async"
                className="h-14 w-14 shrink-0 rounded-xl object-cover sm:aspect-[16/10] sm:h-auto sm:w-full sm:rounded-none"
              />
              <span className="min-w-0 flex-1 sm:px-3 sm:pt-3">
                <span className="line-clamp-2 text-[15px] font-semibold leading-snug">{item.name}</span>
                <span className="mt-0.5 block truncate text-xs text-ink-400">{item.entrega}</span>
              </span>
              <span className="flex shrink-0 items-center gap-3 sm:items-end sm:justify-between sm:px-3 sm:pb-3 sm:pt-2.5">
                <span className="text-right sm:text-left">
                  <span className="block text-[10px] uppercase tracking-wider text-ink-400">Desde</span>
                  <span className="block text-[15px] font-extrabold sm:text-lg sm:leading-tight">{item.price}</span>
                </span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/8 text-white transition-colors group-hover:bg-lime-400 group-hover:text-ink-950">
                  <ArrowIcon />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {red.total > red.items.length ? (
        <Link
          href={`/${red.slug}`}
          className="block border-t border-white/8 px-4 py-3 text-center text-sm font-semibold text-ink-200 hover:text-white"
        >
          Ver los {red.total} de {red.label}
        </Link>
      ) : null}
    </div>
  );
}
