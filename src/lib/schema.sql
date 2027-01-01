PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- Ajustes globales de la tienda (margen, tipo de cambio, textos SEO, claves...)
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Espejo del catálogo de los proveedores. Se refresca con "Sincronizar".
--
-- Hay más de un proveedor y sus números de servicio chocan entre sí (los dos
-- tienen un servicio 1). Por eso service_id es un número propio de la tienda:
-- el del proveedor principal queda igual y el de los demás se corre por un
-- desplazamiento fijo (ver PROVEEDORES en provider.ts). Lo que se le manda a
-- cada API es remote_id.
CREATE TABLE IF NOT EXISTS provider_services (
  service_id           INTEGER PRIMARY KEY,
  provider             TEXT    NOT NULL DEFAULT 'honestsmm',
  remote_id            INTEGER,
  name                 TEXT    NOT NULL,
  clean_name           TEXT    NOT NULL,
  category             TEXT    NOT NULL,
  platform             TEXT    NOT NULL,
  service_type         TEXT    NOT NULL,
  rate_usd_per_1000    REAL    NOT NULL,
  min_qty              INTEGER NOT NULL DEFAULT 1,
  max_qty              INTEGER NOT NULL DEFAULT 10000,
  avg_minutes          INTEGER,
  refill               INTEGER NOT NULL DEFAULT 0,
  cancel               INTEGER NOT NULL DEFAULT 0,
  provider_description TEXT,
  -- Puntajes de calidad (0-100) con los que la tienda elige a qué servicio
  -- pedirle cada pedido. Se recalculan en cada importación.
  refill_days          INTEGER NOT NULL DEFAULT 0,
  -- Minutos que promete el nombre para empezar ("0-1H", "24-48H", "Instant").
  -- La API de servicios no devuelve el tiempo promedio, así que sin esto no
  -- hay ningún plazo del que hablarle al cliente.
  start_minutes        INTEGER,
  drop_score           INTEGER NOT NULL DEFAULT 50,
  speed_score          INTEGER NOT NULL DEFAULT 50,
  -- Cómo ha entregado de verdad con nuestros pedidos (ver rendimiento.ts).
  -- Con esto se corrige lo que promete el nombre al elegir servicio.
  reliability          INTEGER NOT NULL DEFAULT 85,
  route_speed          INTEGER,
  real_minutes         INTEGER,
  real_orders          INTEGER NOT NULL DEFAULT 0,
  -- Región a la que apunta el servicio y subtipo dentro de su categoría.
  -- Se usan para no enrutar un producto a algo que no le corresponde.
  geo                  TEXT    NOT NULL DEFAULT 'global',
  variant              TEXT    NOT NULL DEFAULT '',
  -- Cómo se le pide a la API: default, custom_comments, poll, package...
  -- No todas las formas llevan "quantity".
  order_kind           TEXT    NOT NULL DEFAULT 'default',
  provider_enabled     INTEGER NOT NULL DEFAULT 1,
  last_provider_update TEXT,
  synced_at            TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ps_platform ON provider_services(platform, service_type);
CREATE INDEX IF NOT EXISTS idx_ps_enabled  ON provider_services(provider_enabled);
CREATE INDEX IF NOT EXISTS idx_ps_rate     ON provider_services(rate_usd_per_1000);
-- Índice de la consulta que elige el mejor servicio para un producto.
CREATE INDEX IF NOT EXISTS idx_ps_pick     ON provider_services(platform, service_type, variant, order_kind, provider_enabled, drop_score, speed_score);

-- Productos publicados en la tienda. Uno apunta a un servicio del proveedor.
CREATE TABLE IF NOT EXISTS products (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  slug                TEXT    NOT NULL UNIQUE,
  name                TEXT    NOT NULL,
  platform            TEXT    NOT NULL,
  service_type        TEXT    NOT NULL,
  provider_service_id INTEGER NOT NULL REFERENCES provider_services(service_id),

  short_description   TEXT    NOT NULL DEFAULT '',
  description_html    TEXT    NOT NULL DEFAULT '',
  bullets_json        TEXT    NOT NULL DEFAULT '[]',
  faq_json            TEXT    NOT NULL DEFAULT '[]',

  -- SEO por producto
  seo_title           TEXT,
  seo_description     TEXT,
  seo_keywords        TEXT,
  og_image            TEXT,
  noindex             INTEGER NOT NULL DEFAULT 0,

  image_url           TEXT,
  badge               TEXT,

  price_mode          TEXT    NOT NULL DEFAULT 'auto',   -- auto | manual
  margin_override     REAL,                              -- % que reemplaza al margen global

  -- Nivel de calidad dentro de la misma combinación red + servicio:
  -- 'economico', 'estandar' o 'premium'. Vacío = producto único, sin niveles.
  level               TEXT    NOT NULL DEFAULT '',
  -- 1 = lo publica y lo mantiene al día el generador automático de niveles.
  -- Los textos que edites a mano se respetan igual (ver autolevels.ts).
  auto_managed        INTEGER NOT NULL DEFAULT 0,

  -- Enrutado automático: el cliente elige el producto y la tienda decide a qué
  -- servicio del proveedor pedírselo (el más rápido y con menos caída dentro
  -- del presupuesto). provider_service_id queda como servicio de referencia:
  -- fija el precio, los límites y lo que se muestra en la ficha.
  auto_select         INTEGER NOT NULL DEFAULT 1,
  max_cost_ratio      REAL    NOT NULL DEFAULT 1.35,

  min_qty             INTEGER NOT NULL DEFAULT 100,
  max_qty             INTEGER NOT NULL DEFAULT 10000,

  link_label          TEXT    NOT NULL DEFAULT 'Enlace o usuario',
  link_placeholder    TEXT    NOT NULL DEFAULT 'https://...',
  link_help           TEXT    NOT NULL DEFAULT 'Tu perfil debe ser público al momento de la entrega.',

  delivery_label      TEXT    NOT NULL DEFAULT 'Inicio inmediato',
  quality_label       TEXT    NOT NULL DEFAULT 'Alta calidad',
  refill_days         INTEGER NOT NULL DEFAULT 0,
  guarantee_text      TEXT,

  featured            INTEGER NOT NULL DEFAULT 0,
  published           INTEGER NOT NULL DEFAULT 0,
  sort_order          INTEGER NOT NULL DEFAULT 100,

  -- Calificación propia del producto. 0 = usa la de la tienda.
  rating_value        REAL    NOT NULL DEFAULT 0,
  rating_count        INTEGER NOT NULL DEFAULT 0,

  created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_pub  ON products(published, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_plat ON products(platform, published);
CREATE INDEX IF NOT EXISTS idx_products_type ON products(platform, service_type, published);
-- El índice por nivel (idx_products_level) se crea en db.ts, después de las
-- migraciones: este archivo se ejecuta también sobre bases que ya existen, y
-- ahí la tabla todavía no tiene la columna `level`. Ver migrate().

-- El servicio de referencia que tuvo cada producto con cada proveedor.
--
-- Al cambiar una red de proveedor, cada producto pasa a un servicio
-- equivalente del nuevo. Esto guarda el que tenía antes, para que al volver
-- recupere exactamente el mismo y no uno "parecido". También si estaba
-- publicado: un nivel que el nuevo proveedor no tiene se oculta, y al volver
-- tiene que reaparecer.
CREATE TABLE IF NOT EXISTS product_provider_refs (
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  provider    TEXT    NOT NULL,
  service_id  INTEGER NOT NULL,
  published   INTEGER NOT NULL DEFAULT 1,
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (product_id, provider)
);

-- Packs de cantidad que ve el cliente (100, 250, 500, 1000...).
CREATE TABLE IF NOT EXISTS product_tiers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL,
  price_clp   INTEGER,          -- NULL = precio calculado automáticamente
  popular     INTEGER NOT NULL DEFAULT 0,
  sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tiers_product ON product_tiers(product_id, sort_order);

-- Pedidos de la tienda.
CREATE TABLE IF NOT EXISTS orders (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  code                TEXT    NOT NULL UNIQUE,
  product_id          INTEGER REFERENCES products(id),
  product_name        TEXT    NOT NULL,
  pack_id             TEXT,                -- pack comprado; vacío = un solo producto
  provider_service_id INTEGER NOT NULL,   -- servicio al que se envió de verdad
  reference_service_id INTEGER,            -- servicio con el que se calculó el precio
  quantity            INTEGER NOT NULL,
  link                TEXT    NOT NULL,
  comments            TEXT,                  -- comentarios personalizados, uno por línea
  email               TEXT    NOT NULL,
  phone               TEXT,

  amount_clp          INTEGER NOT NULL,
  discount_clp        INTEGER NOT NULL DEFAULT 0,
  coupon_code         TEXT,
  cost_usd            REAL    NOT NULL DEFAULT 0,

  status              TEXT    NOT NULL DEFAULT 'pending',
  payment_status      TEXT    NOT NULL DEFAULT 'pending',
  payment_provider    TEXT    NOT NULL DEFAULT 'flow',   -- flow | transferencia
  transfer_notified_at TEXT,                              -- el cliente avisó que transfirió
  transfer_reference  TEXT,                               -- número de comprobante que dejó
  payment_ref         TEXT,
  payment_token       TEXT,

  provider_order_id   INTEGER,
  manual_dispatch_at  TEXT,                               -- lo despachaste tú fuera del panel
  reseller_user_id    INTEGER REFERENCES reseller_users(id), -- pedido hecho desde el panel SMM
  provider_status     TEXT,
  start_count         INTEGER,
  remains             INTEGER,
  provider_error      TEXT,

  admin_note          TEXT,
  ip                  TEXT,
  created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  paid_at             TEXT,
  completed_at        TEXT                                -- desde aquí corre la garantía de reposición
);
CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_token   ON orders(payment_token);
CREATE INDEX IF NOT EXISTS idx_orders_email   ON orders(email);

-- Correos que se mandaron por cada pedido. Además del registro, es lo que
-- evita que el cliente reciba el mismo aviso en cada pasada del cron: antes de
-- enviar se mira si ya salió (ver notify.ts).
CREATE TABLE IF NOT EXISTS email_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL,   -- pago_confirmado, pedido_completado...
  recipient   TEXT    NOT NULL,
  provider_id TEXT,               -- id que devuelve Resend
  error       TEXT,               -- NULL = salió bien
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_email_log ON email_log(order_id, kind);

-- Destinos de un pedido: una fila por publicación (o una sola, la del perfil).
-- Cada una se le pide al proveedor por separado, porque el proveedor entrega
-- un enlace por pedido: repartir 3.000 me gusta entre tres publicaciones son
-- tres pedidos suyos y un pedido nuestro.
CREATE TABLE IF NOT EXISTS order_targets (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  position          INTEGER NOT NULL DEFAULT 0,
  link              TEXT    NOT NULL,
  quantity          INTEGER NOT NULL,
  comments          TEXT,
  -- Solo en los packs: qué producto es esta parte y cómo se le llama al cliente.
  product_id        INTEGER,
  label             TEXT,
  reference_service_id INTEGER,
  provider_service_id INTEGER,
  provider_order_id INTEGER,
  provider_status   TEXT,
  provider_error    TEXT,
  start_count       INTEGER,
  remains           INTEGER,
  status            TEXT    NOT NULL DEFAULT 'pending',
  created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_targets_order    ON order_targets(order_id, position);
CREATE INDEX IF NOT EXISTS idx_targets_provider ON order_targets(provider_order_id);

CREATE TABLE IF NOT EXISTS order_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type       TEXT    NOT NULL,
  message    TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id, id DESC);

-- Todo lo que cambió el MCP, para poder revisarlo después. Es la contraparte
-- de darle operaciones a un agente: si nadie estaba mirando, al menos queda
-- escrito qué hizo y cuándo.
CREATE TABLE IF NOT EXISTS mcp_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  accion     TEXT    NOT NULL,
  detalle    TEXT    NOT NULL,
  order_id   INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mcp_log ON mcp_log(id DESC);

CREATE TABLE IF NOT EXISTS coupons (
  code        TEXT PRIMARY KEY,
  kind        TEXT    NOT NULL DEFAULT 'percent',  -- percent | fixed
  value       REAL    NOT NULL,
  min_clp     INTEGER NOT NULL DEFAULT 0,
  max_uses    INTEGER NOT NULL DEFAULT 0,          -- 0 = ilimitado
  used        INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  expires_at  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  filename   TEXT NOT NULL UNIQUE,
  mime       TEXT NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------------ panel SMM
-- Clientes mayoristas: compran al costo + un margen chico y pagan con saldo.
CREATE TABLE IF NOT EXISTS reseller_users (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  email            TEXT    NOT NULL UNIQUE,
  password_hash    TEXT    NOT NULL,
  name             TEXT    NOT NULL DEFAULT '',
  phone            TEXT,
  -- Espejo del saldo para poder consultarlo barato. La verdad está en
  -- wallet_entries: este número se recalcula solo dentro de la transacción que
  -- escribe el movimiento (ver wallet.ts).
  balance_clp      INTEGER NOT NULL DEFAULT 0,
  -- Descuento extra sobre el precio mayorista, por cliente.
  discount_percent REAL    NOT NULL DEFAULT 0,
  status           TEXT    NOT NULL DEFAULT 'active',   -- active | blocked
  admin_note       TEXT,
  created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  last_login_at    TEXT
);

CREATE TABLE IF NOT EXISTS reseller_sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES reseller_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_rsessions_exp ON reseller_sessions(expires_at);

-- Recargas de saldo. Una recarga por Flow se acredita sola; una por
-- transferencia espera a que el dueño la confirme en el panel.
CREATE TABLE IF NOT EXISTS topups (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  code               TEXT    NOT NULL UNIQUE,          -- SL-7K2F9Q
  user_id            INTEGER NOT NULL REFERENCES reseller_users(id) ON DELETE CASCADE,
  amount_clp         INTEGER NOT NULL,
  method             TEXT    NOT NULL,                 -- flow | transferencia
  status             TEXT    NOT NULL DEFAULT 'pending', -- pending | paid | rejected
  payment_token      TEXT,
  payment_ref        TEXT,
  transfer_reference TEXT,
  notified_at        TEXT,                             -- el cliente avisó que transfirió
  created_at         TEXT    NOT NULL DEFAULT (datetime('now')),
  paid_at            TEXT
);
CREATE INDEX IF NOT EXISTS idx_topups_user  ON topups(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_topups_state ON topups(status, method);

-- Libro mayor del saldo: cada peso que entra o sale deja una línea aquí.
CREATE TABLE IF NOT EXISTS wallet_entries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES reseller_users(id) ON DELETE CASCADE,
  kind          TEXT    NOT NULL,   -- recarga | pedido | reembolso | ajuste
  amount_clp    INTEGER NOT NULL,   -- positivo suma, negativo descuenta
  balance_after INTEGER NOT NULL,
  order_id      INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  topup_id      INTEGER REFERENCES topups(id) ON DELETE SET NULL,
  note          TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_wallet_user  ON wallet_entries(user_id, id DESC);
-- Un pedido descuenta una sola vez y se reembolsa una sola vez, pase lo que
-- pase con los reintentos: esto lo garantiza la base, no el código.
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_order_kind
  ON wallet_entries(order_id, kind) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_topup
  ON wallet_entries(topup_id) WHERE topup_id IS NOT NULL;

-- Tickets de soporte. Los abre un mayorista desde su panel o un cliente
-- normal desde el seguimiento de su pedido; en ese caso no hay cuenta y el
-- correo del pedido es toda la identidad que existe. Una solicitud de
-- reposición es un ticket con kind = 'reposicion' y el pedido enganchado.
CREATE TABLE IF NOT EXISTS tickets (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT    NOT NULL UNIQUE,
  user_id    INTEGER REFERENCES reseller_users(id) ON DELETE CASCADE,
  guest_email TEXT,
  order_id   INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  subject    TEXT    NOT NULL,
  kind       TEXT    NOT NULL DEFAULT 'consulta',  -- consulta | problema | reposicion
  status     TEXT    NOT NULL DEFAULT 'abierto',   -- abierto | respondido | cerrado
  access_key TEXT,                                 -- llave del enlace de un ticket sin pedido ni cuenta
  escalated_at TEXT,                               -- cuándo se avisó al dueño que el cliente insiste
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tickets_user  ON tickets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_state ON tickets(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id  INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author     TEXT    NOT NULL,   -- cliente | admin
  body       TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tmessages ON ticket_messages(ticket_id, id);

CREATE TABLE IF NOT EXISTS admin_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL DEFAULT 'Admin',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON admin_sessions(expires_at);

-- Cuentas que ya recibieron la prueba gratis. Una fila por cuenta, para
-- siempre: `target_key` es la red más el perfil normalizado, y el índice único
-- es lo que impide enviarle dos veces a la misma.
CREATE TABLE IF NOT EXISTS trial_claims (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  target_key TEXT    NOT NULL UNIQUE,
  platform   TEXT    NOT NULL,
  link       TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  ip         TEXT,
  order_id   INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_trial_created ON trial_claims(created_at);
CREATE INDEX IF NOT EXISTS idx_trial_ip      ON trial_claims(ip, created_at);
