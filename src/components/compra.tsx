"use client";

import { useEffect, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { revisarCupon, type CuponRevisado } from "@/app/producto/actions";
import { CheckIcon, LockIcon } from "./icons";

/** Piezas que comparten el formulario de la ficha y el de los packs. */

/**
 * Lo que el navegador recuerda de la última compra. Quien vuelve a comprar no
 * debería escribir de nuevo su correo ni su usuario: es la diferencia entre
 * una recompra de diez segundos y una de un minuto. Vive solo en el
 * dispositivo del cliente; si el navegador no deja guardar, no pasa nada.
 */
export const CLAVE_CORREO = "ts:correo";
export const claveDestino = (platform: string) => `ts:destino:${platform}`;

export function leer(clave: string): string {
  try {
    return window.localStorage.getItem(clave) ?? "";
  } catch {
    return "";
  }
}

export function guardar(clave: string, valor: string) {
  try {
    if (valor) window.localStorage.setItem(clave, valor);
  } catch {
    // Navegación privada o almacenamiento lleno: se sigue sin recordar.
  }
}

export const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
export const num = new Intl.NumberFormat("es-CL");

export function BotonesDePago({
  price, disabled, label, transferencia,
}: {
  price: number;
  disabled?: boolean;
  label?: string;
  transferencia: boolean;
}) {
  const { pending } = useFormStatus();

  if (disabled && label) {
    return (
      <button type="button" className="btn btn-primary mt-5 w-full text-base" disabled>
        {label}
      </button>
    );
  }

  return (
    <div className="mt-5 space-y-2.5">
      <button
        type="submit"
        name="metodo"
        value="flow"
        className="btn btn-primary w-full text-base"
        disabled={pending}
      >
        {pending ? "Un momento…" : `Pagar ${clp.format(price)}`}
      </button>

      {transferencia ? (
        <button
          type="submit"
          name="metodo"
          value="transferencia"
          className="btn btn-ghost w-full text-base"
          disabled={pending}
        >
          Pagar por transferencia
        </button>
      ) : null}
    </div>
  );
}

/**
 * Cupón: se revisa contra el total en pantalla y se muestra el descuento antes
 * de pagar. Si cambia el código o el total, hay que aplicarlo de nuevo.
 * Acepta uno en el enlace (?cupon=).
 */
export function useCupon(total: number) {
  const [codigo, setCodigo] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [cupon, setCupon] = useState<CuponRevisado | null>(null);
  const [revisando, revisar] = useTransition();

  useEffect(() => {
    const delEnlace = new URLSearchParams(window.location.search).get("cupon")?.trim();
    if (!delEnlace) return;
    setCodigo(delEnlace.toUpperCase());
    setAbierto(true);
  }, []);
  useEffect(() => {
    setCupon(null);
  }, [codigo, total]);

  function aplicar() {
    const limpio = codigo.trim();
    if (!limpio) return;
    revisar(async () => {
      setCupon(await revisarCupon(limpio, total));
    });
  }

  return {
    codigo, setCodigo, abierto, setAbierto, cupon, revisando, aplicar,
    descuento: cupon?.ok ? cupon.discountClp : 0,
  };
}

export function CampoCupon({
  codigo, setCodigo, abierto, setAbierto, cupon, revisando, aplicar,
}: ReturnType<typeof useCupon>) {
  return (
    <details
      className="text-sm"
      open={abierto}
      onToggle={(event) => setAbierto(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-ink-400 hover:text-white">¿Tienes un cupón?</summary>
      <div className="mt-2 flex gap-2">
        <input
          name="coupon"
          type="text"
          className="field uppercase"
          placeholder="CUPON10"
          autoComplete="off"
          value={codigo}
          onChange={(event) => setCodigo(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              aplicar();
            }
          }}
        />
        <button
          type="button"
          className="btn btn-ghost shrink-0 px-4 py-2 text-sm"
          onClick={aplicar}
          disabled={revisando || !codigo.trim()}
        >
          {revisando ? "…" : "Aplicar"}
        </button>
      </div>
      {cupon ? (
        <p className={`mt-1.5 text-xs ${cupon.ok ? "text-lime-400" : "text-red-300"}`} role="status">
          {cupon.ok ? `Descuento de ${clp.format(cupon.discountClp)} aplicado.` : cupon.error}
        </p>
      ) : null}
    </details>
  );
}

export function NotasDePago({ transferencia }: { transferencia: boolean }) {
  return (
    <ul className="mt-4 space-y-1.5 text-xs text-ink-400">
      <li className="flex items-center gap-1.5">
        <LockIcon className="h-3.5 w-3.5 text-lime-400" />
        Pago por Webpay · el pedido sale solo
      </li>
      {transferencia ? (
        <li className="flex items-center gap-1.5">
          <CheckIcon className="h-3.5 w-3.5 text-lime-400" />
          Por transferencia te damos los datos
        </li>
      ) : null}
      <li className="flex items-center gap-1.5"><CheckIcon className="h-3.5 w-3.5 text-lime-400" /> Nunca pedimos tu contraseña</li>
    </ul>
  );
}
