"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { startCheckout, type CheckoutState } from "@/app/producto/actions";
import type { PricedTier } from "@/lib/types";
import {
  BotonesDePago, CampoCupon, CLAVE_CORREO, claveDestino, clp, guardar, leer, NotasDePago, num, useCupon,
} from "./compra";

type Props = {
  productId: number;
  tiers: PricedTier[];
  minQty: number;
  maxQty: number;
  linkLabel: string;
  linkPlaceholder: string;
  linkHelp: string;
  deliveryLabel: string;
  guaranteeText: string | null;
  /**
   * Precio efectivo por cada 1.000 unidades en CLP (costo + margen o el piso
   * por tipo de servicio, lo que sea mayor). Con esto el precio que ve el
   * comprador en una cantidad libre coincide exactamente con el que recalcula
   * el servidor al crear el pedido.
   */
  ratePer1000Clp: number;
  minPriceClp: number;
  rounding: number;
  /**
   * "custom_comments" cambia el formulario entero: el cliente escribe los
   * comentarios y la cantidad son las líneas que escribió.
   */
  orderKind: string;
  /**
   * El servicio se entrega sobre una publicación (me gusta, vistas,
   * comentarios…) y no sobre el perfil. Cambia dos cosas: el aviso de qué
   * enlace pegar y la posibilidad de repartir el pedido entre varias.
   */
  porPublicacion: boolean;
  /** Si está activo, se muestra el segundo botón de pago por transferencia. */
  transferencia: boolean;
  /** Red del producto: el último usuario se recuerda por red, no por producto. */
  platform: string;
};

/** Precio por unidad: con decimales solo cuando hacen falta para comparar. */
function porUnidad(priceClp: number, quantity: number): string {
  const valor = priceClp / Math.max(1, quantity);
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
    maximumFractionDigits: valor >= 100 ? 0 : valor >= 10 ? 1 : 2,
  }).format(valor);
}

/** Misma terminación comercial que aplica el servidor en src/lib/pricing.ts */
function roundToEnding(value: number, ending: number): number {
  if (ending <= 0) return Math.ceil(value / 10) * 10;
  const step = ending < 100 ? 100 : 1000;
  const base = Math.floor(value / step) * step + ending;
  return base >= value ? base : base + step;
}

export function BuyBox(props: Props) {
  const { tiers, minQty, maxQty, ratePer1000Clp, minPriceClp } = props;
  const defaultTier = tiers.find((t) => t.popular) ?? tiers[0];

  const isCustomComments = props.orderKind === "custom_comments";

  const [selected, setSelected] = useState<number | "custom">(defaultTier?.id ?? "custom");
  const [customQty, setCustomQty] = useState<number>(defaultTier?.quantity ?? minQty);
  const [comments, setComments] = useState("");
  const [state, formAction] = useActionState<CheckoutState, FormData>(startCheckout, {});

  // Campos controlados: React vacía los campos sueltos de un formulario cuando
  // la acción termina, así que un error del servidor ("la cuenta está
  // privada") borraba el usuario y el correo y obligaba a escribir todo otra vez.
  const [link, setLink] = useState("");
  const [email, setEmail] = useState("");
  const [recordado, setRecordado] = useState(false);

  // El paquete con el precio por unidad más bajo. Se marca solo si de verdad
  // es más barato que otro: con un único precio no hay nada que comparar.
  const mejorPrecioId = useMemo(() => {
    if (tiers.length < 2) return null;
    const unidad = (t: PricedTier) => t.priceClp / Math.max(1, t.quantity);
    const mejor = tiers.reduce((a, b) => (unidad(b) < unidad(a) ? b : a));
    const peor = tiers.reduce((a, b) => (unidad(b) > unidad(a) ? b : a));
    return unidad(mejor) < unidad(peor) * 0.97 ? mejor.id : null;
  }, [tiers]);

  // Al abrir: lo que venga en el enlace ("volver a pedir lo mismo") manda
  // sobre lo que recuerda el navegador.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const destino = query.get("destino")?.trim() ?? "";
    const cantidad = Number(query.get("cantidad"));

    const correo = leer(CLAVE_CORREO);
    if (correo) setEmail(correo);

    if (destino) {
      setLink(destino);
    } else if (!props.porPublicacion) {
      // Solo perfiles: el enlace de una publicación cambia en cada compra.
      const anterior = leer(claveDestino(props.platform));
      if (anterior) {
        setLink(anterior);
        setRecordado(true);
      }
    }

    if (!isCustomComments && Number.isFinite(cantidad) && cantidad >= minQty && cantidad <= maxQty) {
      const tier = tiers.find((t) => t.quantity === cantidad);
      setSelected(tier ? tier.id : "custom");
      setCustomQty(cantidad);
    }
    // Solo al montar: después manda lo que escriba la persona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function recordar() {
    guardar(CLAVE_CORREO, email.trim());
    if (!props.porPublicacion && !repartir) guardar(claveDestino(props.platform), link.trim());
  }

  // Reparto entre publicaciones. Solo tiene sentido en los servicios que se
  // entregan sobre una publicación: repartir seguidores entre dos perfiles
  // sería otro pedido, no este.
  const puedeRepartir = props.porPublicacion && !isCustomComments;
  const [repartir, setRepartir] = useState(false);
  const [enlaces, setEnlaces] = useState("");

  const listaEnlaces = useMemo(
    () => enlaces.split(/[\r\n,]+/).map((l) => l.trim()).filter(Boolean),
    [enlaces],
  );
  const destinos = repartir ? Math.max(1, listaEnlaces.length) : 1;

  const commentLines = useMemo(
    () => comments.split("\n").map((line) => line.trim()).filter(Boolean),
    [comments],
  );

  // `quantity` es la cantidad por destino, igual que en el servidor: cada
  // publicación recibe esa cantidad y se cobra una vez por cada una.
  const { quantity, price } = useMemo(() => {
    if (isCustomComments) {
      const qty = commentLines.length;
      const raw = (qty / 1000) * ratePer1000Clp;
      return { quantity: qty, price: Math.max(minPriceClp, roundToEnding(raw, props.rounding)) };
    }
    if (selected === "custom") {
      const qty = Math.min(maxQty, Math.max(minQty, Math.round(customQty) || minQty));
      const raw = (qty / 1000) * ratePer1000Clp;
      return { quantity: qty, price: Math.max(minPriceClp, roundToEnding(raw, props.rounding)) };
    }
    const tier = tiers.find((t) => t.id === selected) ?? defaultTier;
    return { quantity: tier?.quantity ?? minQty, price: tier?.priceClp ?? minPriceClp };
  }, [isCustomComments, commentLines.length, selected, customQty, tiers, defaultTier,
      minQty, maxQty, ratePer1000Clp, minPriceClp, props.rounding]);

  const totalUnidades = quantity * destinos;
  const totalPrecio = price * destinos;

  const cupon = useCupon(totalPrecio);
  const descuento = cupon.descuento;
  const aPagar = totalPrecio - descuento;

  // La siguiente cantidad que cuesta más que la elegida, si rinde al menos lo
  // mismo por unidad. Solo si el salto es razonable: a quien mira 100 no se le
  // ofrecen 5.000.
  const siguiente = useMemo(() => {
    const actual = tiers.find((t) => t.id === selected);
    if (!actual || isCustomComments) return null;
    const mayor = tiers
      .filter((t) => t.quantity > actual.quantity && t.priceClp > actual.priceClp)
      .sort((x, y) => x.quantity - y.quantity)[0];
    if (!mayor || mayor.priceClp > actual.priceClp * 2.6) return null;
    // Con margen de redondeo: $4.990 y $2.490 son el mismo precio por unidad.
    return mayor.priceClp / mayor.quantity <= (actual.priceClp / actual.quantity) * 1.02
      ? { ...mayor, extra: mayor.priceClp - actual.priceClp, mas: mayor.quantity - actual.quantity }
      : null;
  }, [tiers, selected, isCustomComments]);

  return (
    <form action={formAction} onSubmit={recordar} className="card p-5 sm:p-6">
      <input type="hidden" name="productId" value={props.productId} />
      <input type="hidden" name="quantity" value={quantity} />

      {isCustomComments ? (
        <>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-400">
            Escribe tus comentarios
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-ink-400">
            Uno por línea. Se publican en el orden que los escribas, repartidos en el tiempo.
            Entre {num.format(minQty)} y {num.format(maxQty)}.
          </p>
          <textarea
            name="comments"
            rows={7}
            required
            className="field mt-3 leading-relaxed"
            placeholder={"Qué buena foto\nMe encanta 😍\n¿Dónde lo compraste?\nTe quedó increíble"}
            value={comments}
            onChange={(event) => setComments(event.target.value)}
          />
          <p className="mt-1.5 text-xs text-ink-400">
            {commentLines.length === 0
              ? "Todavía no escribes ninguno."
              : `${num.format(commentLines.length)} comentario${commentLines.length === 1 ? "" : "s"}`}
            {commentLines.length > 0 && commentLines.length < minQty
              ? ` · te faltan ${num.format(minQty - commentLines.length)} para el mínimo`
              : ""}
            {commentLines.length > maxQty ? ` · te pasaste del máximo (${num.format(maxQty)})` : ""}
          </p>
        </>
      ) : (
        <>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-400">Elige la cantidad</h2>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {tiers.map((tier) => {
          const active = selected === tier.id;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => setSelected(tier.id)}
              aria-pressed={active}
              className={`relative rounded-xl border px-3 py-3 text-left transition-colors ${
                active
                  ? "border-lime-400 bg-lime-400/10"
                  : "border-white/10 bg-white/4 hover:border-white/25"
              }`}
            >
              {tier.popular ? (
                <span className="absolute -top-2 right-2 rounded-full bg-accent-500 px-1.5 py-0.5 text-[9px] font-bold uppercase">
                  Popular
                </span>
              ) : null}
              <span className="font-display block text-lg font-bold leading-tight">{num.format(tier.quantity)}</span>
              <span className="block text-sm font-semibold text-ink-200">{clp.format(tier.priceClp)}</span>
              <span className="mt-0.5 block text-[11px] leading-tight text-ink-400">
                {porUnidad(tier.priceClp, tier.quantity)} c/u
                {tier.id === mejorPrecioId ? (
                  <span className="font-semibold text-lime-400"> · mejor precio</span>
                ) : null}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSelected("custom")}
          aria-pressed={selected === "custom"}
          className={`rounded-xl border px-3 py-3 text-left transition-colors ${
            selected === "custom"
              ? "border-lime-400 bg-lime-400/10"
              : "border-white/10 bg-white/4 hover:border-white/25"
          }`}
        >
          <span className="block text-base font-bold">Otra</span>
          <span className="block text-sm text-ink-400">cantidad</span>
        </button>
      </div>

        </>
      )}

      {!isCustomComments && selected === "custom" ? (
        <div className="mt-4">
          <label className="field-label" htmlFor="customQty">
            Cantidad exacta (entre {num.format(minQty)} y {num.format(maxQty)})
          </label>
          <input
            id="customQty"
            type="number"
            className="field"
            min={minQty}
            max={maxQty}
            step={10}
            value={customQty}
            onChange={(e) => setCustomQty(Number(e.target.value))}
          />
        </div>
      ) : null}

      {siguiente ? (
        <button
          type="button"
          onClick={() => setSelected(siguiente.id)}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-lime-400/35 bg-lime-400/8 px-4 py-2.5 text-left text-sm transition-colors hover:border-lime-400"
        >
          <span>
            Por <strong>{clp.format(siguiente.extra)}</strong> más llevas {num.format(siguiente.mas)} más
          </span>
          <span className="shrink-0 font-semibold text-lime-400">Subir a {num.format(siguiente.quantity)}</span>
        </button>
      ) : null}

      <div className="mt-5 space-y-4">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label className="field-label" htmlFor={repartir ? "links" : "link"}>
              {repartir ? "Enlaces de las publicaciones" : props.linkLabel}
            </label>
            {puedeRepartir ? (
              <button
                type="button"
                onClick={() => setRepartir((v) => !v)}
                className="text-xs font-semibold text-brand-300 hover:text-white"
              >
                {repartir ? "Volver a una sola" : "Repartir entre varias publicaciones"}
              </button>
            ) : null}
          </div>

          {repartir ? (
            <>
              <textarea
                id="links"
                name="links"
                rows={4}
                required
                className="field mt-1 font-mono text-xs leading-relaxed"
                placeholder={`${props.linkPlaceholder}\n${props.linkPlaceholder}`}
                value={enlaces}
                onChange={(event) => setEnlaces(event.target.value)}
              />
              <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
                Un enlace por línea. Cada publicación recibe {num.format(quantity)} y se cobra
                aparte: son pedidos distintos para la plataforma.
              </p>
              <p className="mt-1 text-xs text-ink-300">
                {listaEnlaces.length === 0
                  ? "Todavía no pegas ninguno."
                  : `${num.format(listaEnlaces.length)} publicación${
                      listaEnlaces.length === 1 ? "" : "es"
                    } · ${num.format(totalUnidades)} en total`}
              </p>
            </>
          ) : (
            <>
              <input
                id="link"
                name="link"
                type="text"
                required
                autoComplete="off"
                className="field mt-1"
                placeholder={props.linkPlaceholder}
                value={link}
                onChange={(event) => {
                  setLink(event.target.value);
                  setRecordado(false);
                }}
              />
              {recordado && link ? (
                <p className="mt-1.5 text-xs leading-relaxed text-ink-200">
                  Es el de tu última compra.{" "}
                  <button
                    type="button"
                    className="font-semibold text-brand-300 hover:text-white"
                    onClick={() => {
                      setLink("");
                      setRecordado(false);
                    }}
                  >
                    Usar otro
                  </button>
                </p>
              ) : null}
              <p className="mt-1.5 text-xs leading-relaxed text-ink-400">{props.linkHelp}</p>
              {props.porPublicacion ? (
                <p className="mt-1 text-xs leading-relaxed text-amber-200/90">
                  Tiene que ser el enlace de la publicación, no el de tu perfil: aquí no se
                  entrega sobre la cuenta.
                </p>
              ) : null}
            </>
          )}
        </div>

        <div>
          <label className="field-label" htmlFor="email">Tu correo</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="field"
            placeholder="tucorreo@ejemplo.cl"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <p className="mt-1.5 text-xs text-ink-400">
            {props.transferencia
              ? "Para identificar tu pedido."
              : "Ahí llegan el comprobante y tu código de pedido."}
          </p>
        </div>

        <CampoCupon {...cupon} />
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-white/4 px-4 py-3">
        <div>
          <span className="block text-xs text-ink-400">
            {num.format(totalUnidades)} {isCustomComments ? "comentarios" : "unidades"}
            {repartir && listaEnlaces.length > 1
              ? ` · ${num.format(quantity)} en cada una de ${num.format(listaEnlaces.length)}`
              : ""}
          </span>
          <span className="font-display text-3xl font-extrabold leading-tight">
            {descuento > 0 ? (
              <span className="mr-2 text-base font-semibold text-ink-400 line-through">
                {clp.format(totalPrecio)}
              </span>
            ) : null}
            {clp.format(aPagar)}
          </span>
        </div>
        <span className="text-right text-xs leading-relaxed text-ink-400">
          {props.deliveryLabel}
          {props.guaranteeText ? <><br />{props.guaranteeText}</> : null}
        </span>
      </div>

      {state.error ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <BotonesDePago
        price={aPagar}
        transferencia={props.transferencia}
        disabled={
          (isCustomComments && (commentLines.length < minQty || commentLines.length > maxQty)) ||
          (repartir && listaEnlaces.length === 0)
        }
        label={
          repartir && listaEnlaces.length === 0
            ? "Pega al menos un enlace"
            : commentLines.length > maxQty
              ? `Máximo ${num.format(maxQty)} comentarios`
              : `Escribe al menos ${num.format(minQty)} comentario${minQty === 1 ? "" : "s"}`
        }
      />

      <NotasDePago transferencia={props.transferencia} />
    </form>
  );
}
