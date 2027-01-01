"use client";

import { useActionState, useEffect, useState } from "react";
import { comprarPack, type CheckoutState } from "@/app/producto/actions";
import {
  BotonesDePago, CampoCupon, CLAVE_CORREO, claveDestino, clp, guardar, leer, NotasDePago, useCupon,
} from "./compra";

type Props = {
  packId: string;
  platform: string;
  precioClp: number;
  separadoClp: number;
  ahorroClp: number;
  /** Campo del perfil, si alguna parte va a la cuenta. */
  perfil: { label: string; placeholder: string } | null;
  /** Campo de la publicación, con lo que se entrega en ella. */
  publicacion: { label: string; placeholder: string; ayuda: string } | null;
  transferencia: boolean;
};

/** Formulario de compra de un pack: dos enlaces como máximo y un solo pago. */
export function PackBox(props: Props) {
  const [state, formAction] = useActionState<CheckoutState, FormData>(comprarPack, {});
  const [perfil, setPerfil] = useState("");
  const [publicacion, setPublicacion] = useState("");
  const [email, setEmail] = useState("");
  const cupon = useCupon(props.precioClp);
  const aPagar = props.precioClp - cupon.descuento;

  useEffect(() => {
    setEmail(leer(CLAVE_CORREO));
    setPerfil(leer(claveDestino(props.platform)));
  }, [props.platform]);

  function recordar() {
    guardar(CLAVE_CORREO, email.trim());
    guardar(claveDestino(props.platform), perfil.trim());
  }

  return (
    <form action={formAction} onSubmit={recordar} className="card p-5 sm:p-6">
      <input type="hidden" name="packId" value={props.packId} />

      <div className="flex items-end justify-between gap-3">
        <div>
          {props.ahorroClp > 0 ? (
            <span className="block text-sm text-ink-400">
              Por separado <span className="line-through">{clp.format(props.separadoClp)}</span>
            </span>
          ) : null}
          <span className="font-display text-4xl font-extrabold leading-tight">{clp.format(aPagar)}</span>
        </div>
        {props.ahorroClp > 0 ? (
          <span className="rounded-lg bg-lime-400 px-2.5 py-1 text-sm font-bold text-ink-950">
            Ahorras {clp.format(props.ahorroClp)}
          </span>
        ) : null}
      </div>

      <div className="mt-5 space-y-4">
        {props.perfil ? (
          <div>
            <label className="field-label" htmlFor="perfil">{props.perfil.label}</label>
            <input
              id="perfil"
              name="perfil"
              required
              autoComplete="off"
              className="field"
              placeholder={props.perfil.placeholder}
              value={perfil}
              onChange={(e) => setPerfil(e.target.value)}
            />
            <p className="mt-1.5 text-xs text-ink-400">La cuenta tiene que estar pública.</p>
          </div>
        ) : null}

        {props.publicacion ? (
          <div>
            <label className="field-label" htmlFor="publicacion">{props.publicacion.label}</label>
            <input
              id="publicacion"
              name="publicacion"
              required
              autoComplete="off"
              className="field"
              placeholder={props.publicacion.placeholder}
              value={publicacion}
              onChange={(e) => setPublicacion(e.target.value)}
            />
            <p className="mt-1.5 text-xs text-ink-400">{props.publicacion.ayuda}</p>
          </div>
        ) : null}

        <div>
          <label className="field-label" htmlFor="email">Tu correo</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            className="field"
            placeholder="tucorreo@ejemplo.cl"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <CampoCupon {...cupon} />
      </div>

      {state.error ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <BotonesDePago price={aPagar} transferencia={props.transferencia} />
      <NotasDePago transferencia={props.transferencia} />
    </form>
  );
}
