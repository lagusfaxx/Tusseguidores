import { all, run } from "./db";

export type SettingsMap = Record<string, string>;

/** Valores por defecto. Todo esto es editable desde /admin/ajustes. */
export const DEFAULT_SETTINGS: SettingsMap = {
  site_name: "TusSeguidores",
  site_domain: "tusseguidores.cl",
  site_url: "https://tusseguidores.cl",
  site_tagline: "Seguidores, likes y visualizaciones para tus redes, en pesos chilenos",
  site_description:
    "Compra seguidores, likes y visualizaciones para Instagram, TikTok, YouTube y más. Entrega automática en minutos, pago seguro con Webpay y soporte en Chile.",
  contact_email: "hola@tusseguidores.cl",
  contact_whatsapp: "",

  // Precios
  usd_clp: "980",
  margin_percent: "180",
  price_rounding: "90",     // redondea a terminación .., 90 -> $X.X90
  min_price_clp: "1990",
  min_rate_json: "",
  // Margen con el que están calibrados los pisos de arriba. Los pisos se
  // escalan con el margen vigente respecto de este valor, para que mover el
  // margen global mueva de verdad todos los precios.
  margin_reference: "180",
  // Mantiene el catálogo por niveles (económico / estándar / premium) al día
  // en cada sincronización con el proveedor.
  auto_levels: "1",

  // Packs: varios servicios de una red en una sola compra. El descuento es
  // sobre lo que cuestan las partes por separado. Ver lib/packs.ts.
  packs_enabled: "1",
  packs_discount_percent: "12",

  // Proveedor
  provider_url: "https://honestsmm.com/api/v2",
  provider_key: "",
  auto_send_to_provider: "1",
  provider_balance: "",
  provider_balance_at: "",
  // Aviso cuando el saldo del proveedor baja de este monto, en dólares.
  low_balance_usd: "10",

  // Segundo proveedor (JustAnotherPanel). Mismo protocolo que el principal.
  jap_url: "https://justanotherpanel.com/api/v2",
  jap_key: "",
  jap_balance: "",
  jap_balance_at: "",
  // Qué proveedor atiende cada red, como JSON: {"instagram":"jap"}. Las redes
  // que no figuran van con el principal. Se cambia en /admin/proveedores.
  proveedor_por_red: "{}",

  // Transferencia bancaria: el pedido queda esperando tu confirmación y no
  // sale al proveedor hasta que la marques como recibida.
  transfer_enabled: "0",
  transfer_bank: "",
  transfer_account_type: "Cuenta Corriente",
  transfer_account_number: "",
  transfer_holder: "",
  transfer_rut: "",
  transfer_email: "",
  transfer_instructions: "",

  // Correos transaccionales (Resend)
  email_enabled: "1",
  resend_api_key: "",
  // Remitente. Puede ser solo la dirección ("pedidos@tusseguidores.cl") o el
  // formato completo ("TusSeguidores <pedidos@tusseguidores.cl>"). El dominio
  // tiene que estar verificado en Resend.
  email_from: "",
  email_reply_to: "",
  // A dónde llegan los avisos internos. Vacío = el correo de contacto.
  email_admin: "",
  email_admin_alerts: "1",
  // Aviso de cada pedido que entra, aunque todavía no esté pagado.
  email_admin_new_orders: "1",
  // Un correo, una sola vez, a quien abrió el pago con Webpay y no lo terminó.
  // Apagado de fábrica: escribirle a los clientes es una decisión del dueño.
  email_pago_recordatorio: "0",

  // Panel SMM de reventa (clientes mayoristas con saldo)
  reseller_enabled: "1",
  // Margen sobre el costo del proveedor. Muy por debajo del de la tienda: el
  // mayorista compra volumen y paga por adelantado.
  reseller_margin_percent: "30",
  reseller_min_topup_clp: "10000",
  reseller_min_order_clp: "200",
  reseller_welcome: "",

  // Prueba gratis: unos pocos seguidores, una vez por cuenta. Ver lib/prueba.ts.
  trial_enabled: "1",
  trial_quantity: "20",
  // Redes donde se ofrece, separadas por coma.
  trial_platforms: "instagram,tiktok",
  // Topes de pruebas en 24 horas: en total (0 = sin tope) y por IP.
  trial_daily_limit: "50",
  trial_per_ip_daily: "3",

  // Asistente de tickets (OpenAI). Contesta solo y avisa al dueño cuando el
  // cliente insiste o el caso necesita una persona. Ver lib/ia-tickets.ts.
  ia_tickets_enabled: "0",
  openai_api_key: "",
  openai_model: "gpt-4o-mini",
  // Lo que el asistente tiene que saber además de las reglas de la tienda.
  ia_instrucciones: "",

  // Flow.cl
  flow_api_key: "",
  flow_secret_key: "",
  flow_sandbox: "1",

  // SEO
  seo_home_title: "Comprar seguidores en Chile | TusSeguidores.cl",
  seo_home_description:
    "Compra seguidores, likes y visualizaciones para Instagram, TikTok y YouTube en Chile. Entrega inmediata, precios en pesos y pago seguro.",
  seo_home_keywords:
    "comprar seguidores chile, seguidores instagram, likes tiktok, visualizaciones youtube",
  seo_home_text: "",
  // Cuando está activo, las páginas sin texto propio lo generan con los datos
  // reales de la tienda. Escribir uno a mano siempre manda sobre esto.
  auto_seo_text: "1",
  google_site_verification: "",
  google_analytics_id: "",

  // Calificación del servicio. Se muestra en la tienda y se publica como
  // aggregateRating: es lo que hace que el resultado de Google salga con
  // estrellas. Sin número de opiniones no se muestra nada.
  rating_enabled: "1",
  rating_value: "4.8",
  rating_count: "0",

  // Operación
  // Reloj interno: cada 10 minutos reenvía pedidos atascados, actualiza
  // estados y saldos. Ver lib/mantenimiento.ts.
  auto_mantenimiento: "1",
  // Cada cuántas horas baja el catálogo de los proveedores y recalcula la
  // calidad. 0 = solo a mano.
  auto_sync_catalog_hours: "6",
  mantenimiento_at: "",
  cron_secret: "",
  orders_enabled: "1",
  // Llave del servidor MCP. En blanco, /api/mcp no responde a nadie.
  mcp_token: "",
};

let cache: { data: SettingsMap; at: number } | null = null;
const TTL_MS = 15_000;

export function getSettings(): SettingsMap {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const rows = all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const data: SettingsMap = { ...DEFAULT_SETTINGS };
  for (const row of rows) data[row.key] = row.value;
  cache = { data, at: Date.now() };
  return data;
}

export function getSetting(key: string, fallback = ""): string {
  return getSettings()[key] ?? fallback;
}

export function getNumberSetting(key: string, fallback = 0): number {
  const raw = getSetting(key, "");
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function getBoolSetting(key: string, fallback = false): boolean {
  const raw = getSetting(key, "");
  if (raw === "") return fallback;
  return raw === "1" || raw.toLowerCase() === "true";
}

export function setSettings(values: SettingsMap) {
  const stmt = "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value";
  for (const [key, value] of Object.entries(values)) run(stmt, [key, value ?? ""]);
  cache = null;
}

export function invalidateSettings() {
  cache = null;
}
