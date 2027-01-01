import { all, db } from "./db";
import { dailyRateFromName, FIABILIDAD_INICIAL, measuredSpeedScore } from "./quality.mjs";

/**
 * Cómo entrega de verdad cada servicio, medido con nuestros propios pedidos.
 *
 * Los puntajes de quality.mjs salen del nombre que escribe el proveedor, y el
 * nombre promete lo que quiere: un "Instant · Non Drop" puntúa altísimo aunque
 * los últimos diez pedidos sigan en cero. Aquí se mira qué pasó con cada envío
 * y se corrige el puntaje con dos datos:
 *
 * - reliability: qué parte de lo pedido llegó. Cancelado o trabado cuenta 0.
 * - route_speed: la velocidad del nombre, acercada a las horas que tardó.
 *
 * Lo reciente pesa más (la mitad cada 30 días), así que un servicio castigado
 * que lleva tiempo sin usarse vuelve de a poco a ser candidato.
 */

const VENTANA_DIAS = 120;
const VIDA_MEDIA_DIAS = 30;
/** Pasado esto sin terminar, el envío se da por trabado. */
const HORAS_TRABADO = 72;
/** Envíos imaginarios con el cumplimiento inicial: uno malo no condena a nadie. */
const PESO_INICIAL = 2;

type Envio = {
  service_id: number;
  status: string;
  quantity: number;
  remains: number | null;
  prueba: number;
  dias: number;
  minutos: number;
};

/** Parte entregada de un envío (0 a 1), o null si todavía no se puede juzgar. */
function entregado(e: Envio): number | null {
  const parte =
    e.remains == null ? 0 : Math.min(1, Math.max(0, (e.quantity - e.remains) / e.quantity));
  if (e.status === "completed") return 1;
  if (e.status === "partial") return parte;
  if (["canceled", "failed", "refunded"].includes(e.status)) return 0;
  return e.minutos >= HORAS_TRABADO * 60 ? parte : null;
}

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Recalcula el rendimiento de todos los servicios. Devuelve cuántos tienen historial. */
export function medirServicios(): number {
  // El envío se fecha con su línea del historial y no con la compra: un pedido
  // que esperó dos días por falta de saldo no es culpa del servicio. Para los
  // abiertos, `updated_at` se mueve en cada consulta, así que cuenta "ahora".
  const envios = all<Envio>(
    `SELECT service_id, status, quantity, remains, prueba,
            julianday('now') - julianday(salida) AS dias,
            (julianday(CASE WHEN status IN ('completed', 'partial') THEN fin ELSE datetime('now') END)
              - julianday(salida)) * 1440 AS minutos
       FROM (SELECT t.provider_service_id AS service_id, t.status, t.quantity, t.remains,
                    t.updated_at AS fin,
                    (o.payment_provider = 'prueba') AS prueba,
                    (SELECT MIN(e.created_at) FROM order_events e
                      WHERE e.order_id = t.order_id AND e.type = 'sent'
                        AND e.message LIKE '%(pedido ' || t.provider_order_id || ')%') AS salida
               FROM order_targets t JOIN orders o ON o.id = t.order_id
              WHERE t.provider_order_id IS NOT NULL AND t.provider_service_id IS NOT NULL)
      WHERE salida IS NOT NULL AND julianday('now') - julianday(salida) <= ?`,
    [VENTANA_DIAS],
  );

  const porServicio = new Map<number, Envio[]>();
  for (const e of envios) {
    const lista = porServicio.get(e.service_id);
    if (lista) lista.push(e);
    else porServicio.set(e.service_id, [e]);
  }

  const servicios = all<{ service_id: number; clean_name: string; speed_score: number }>(
    "SELECT service_id, clean_name, speed_score FROM provider_services",
  );
  const guardar = db.prepare(
    `UPDATE provider_services
        SET reliability = @reliability, route_speed = @route_speed,
            real_minutes = @real_minutes, real_orders = @real_orders
      WHERE service_id = @service_id
        AND (reliability != @reliability OR route_speed IS NOT @route_speed
             OR real_minutes IS NOT @real_minutes OR real_orders != @real_orders)`,
  );

  let medidos = 0;
  db.transaction(() => {
    for (const s of servicios) {
      let peso = PESO_INICIAL;
      let logrado = (PESO_INICIAL * FIABILIDAD_INICIAL) / 100;
      let juzgados = 0;
      const tiempos: number[] = [];
      for (const e of porServicio.get(s.service_id) ?? []) {
        const parte = entregado(e);
        if (parte == null) continue;
        const w = 0.5 ** (Math.max(0, e.dias) / VIDA_MEDIA_DIAS);
        peso += w;
        logrado += w * parte;
        juzgados++;
        // Veinte seguidores de prueba llegan en minutos con cualquiera: sirven
        // para saber si entrega, no para saber qué tan rápido.
        if (e.status === "completed" && !e.prueba) tiempos.push(Math.max(1, e.minutos));
      }
      if (juzgados) medidos++;

      const real = tiempos.length ? Math.round(mediana(tiempos)) : null;
      const prometida = Math.max(0, Math.min(100, s.speed_score + ajustePorRitmo(s.clean_name)));
      const confianza = tiempos.length / (tiempos.length + 2);
      guardar.run({
        service_id: s.service_id,
        reliability: Math.round((logrado / peso) * 100),
        route_speed: Math.round(
          real == null ? prometida : prometida * (1 - confianza) + measuredSpeedScore(real) * confianza,
        ),
        real_minutes: real,
        real_orders: juzgados,
      });
    }
  })();
  return medidos;
}

/** "Instant" a 100 por día no es rápido: el ritmo también cuenta. */
function ajustePorRitmo(nombre: string): number {
  const porDia = dailyRateFromName(nombre);
  if (porDia == null) return 0;
  if (porDia >= 50_000) return 6;
  if (porDia >= 10_000) return 3;
  if (porDia >= 2_000) return 0;
  if (porDia >= 1_000) return -8;
  return -22;
}
