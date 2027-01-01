import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import {
  dropScore, speedScore, refillDaysFromName, detectGeo, detectVariant, detectOrderKind,
  startMinutesFromName,
} from "./quality.mjs";

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");

export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, "tusseguidores.db");

declare global {
  // Next recarga módulos en dev; mantenemos una sola conexión.
  var __tsDb: Database.Database | undefined;
}

function open(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const database = new Database(DB_PATH);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.pragma("synchronous = NORMAL");
  const schemaPath = path.join(process.cwd(), "src", "lib", "schema.sql");
  const schema = fs.existsSync(schemaPath)
    ? fs.readFileSync(schemaPath, "utf8")
    : fs.readFileSync(path.join(process.cwd(), "schema.sql"), "utf8");
  database.exec(schema);
  migrate(database);
  return database;
}

/**
 * schema.sql solo crea tablas que no existan, así que las columnas nuevas hay
 * que agregarlas aparte para no perder la base de datos de un sitio ya en
 * producción. ALTER TABLE ADD COLUMN en SQLite es instantáneo.
 */
function migrate(database: Database.Database) {
  const columns = (table: string) =>
    new Set(
      (database.pragma(`table_info(${table})`) as { name: string }[]).map((row) => row.name),
    );

  const additions: [string, string, string][] = [
    ["provider_services", "refill_days", "INTEGER NOT NULL DEFAULT 0"],
    ["provider_services", "drop_score", "INTEGER NOT NULL DEFAULT 50"],
    ["provider_services", "speed_score", "INTEGER NOT NULL DEFAULT 50"],
    ["provider_services", "geo", "TEXT NOT NULL DEFAULT 'global'"],
    ["provider_services", "variant", "TEXT NOT NULL DEFAULT ''"],
    ["provider_services", "order_kind", "TEXT NOT NULL DEFAULT 'default'"],
    ["provider_services", "start_minutes", "INTEGER"],
    ["provider_services", "reliability", "INTEGER NOT NULL DEFAULT 85"],
    ["provider_services", "route_speed", "INTEGER"],
    ["provider_services", "real_minutes", "INTEGER"],
    ["provider_services", "real_orders", "INTEGER NOT NULL DEFAULT 0"],
    ["orders", "comments", "TEXT"],
    ["orders", "transfer_notified_at", "TEXT"],
    ["orders", "transfer_reference", "TEXT"],
    ["products", "auto_select", "INTEGER NOT NULL DEFAULT 1"],
    ["products", "max_cost_ratio", "REAL NOT NULL DEFAULT 1.35"],
    ["orders", "reference_service_id", "INTEGER"],
    ["products", "level", "TEXT NOT NULL DEFAULT ''"],
    ["products", "auto_managed", "INTEGER NOT NULL DEFAULT 0"],
    ["orders", "manual_dispatch_at", "TEXT"],
    ["orders", "reseller_user_id", "INTEGER"],
    ["products", "rating_value", "REAL NOT NULL DEFAULT 0"],
    ["products", "rating_count", "INTEGER NOT NULL DEFAULT 0"],
    // Cuándo terminó la entrega. Es el día desde el que corre la garantía de
    // reposición, así que no sirve `updated_at`: ese se mueve con cualquier
    // cambio posterior y le regalaría días a un pedido viejo.
    ["orders", "completed_at", "TEXT"],
    // Segundo proveedor: de quién es cada servicio y su número en esa API.
    ["provider_services", "provider", "TEXT NOT NULL DEFAULT 'honestsmm'"],
    ["provider_services", "remote_id", "INTEGER"],
    // Packs: un pedido con varios productos. Cada destino sabe el suyo.
    ["orders", "pack_id", "TEXT"],
    ["order_targets", "product_id", "INTEGER"],
    ["order_targets", "label", "TEXT"],
    ["order_targets", "reference_service_id", "INTEGER"],
  ];

  const added: string[] = [];
  for (const [table, column, definition] of additions) {
    if (columns(table).has(column)) continue;
    try {
      database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      added.push(`${table}.${column}`);
    } catch (error) {
      // Durante el build, Next abre la base desde varios procesos a la vez:
      // dos pueden leer la tabla sin la columna y los dos intentar agregarla.
      // El segundo pierde, y eso está bien: la columna quedó puesta igual.
      if (!/duplicate column name/i.test(String(error))) throw error;
    }
  }

  // `tickets` nació solo para los mayoristas, con user_id obligatorio. Los
  // clientes de la tienda no tienen cuenta, así que la columna pasa a ser
  // opcional. SQLite no sabe quitar un NOT NULL: hay que rehacer la tabla.
  const ticketsInfo = database.pragma("table_info(tickets)") as {
    name: string;
    notnull: number;
  }[];
  const userIdObligatorio = ticketsInfo.some((c) => c.name === "user_id" && c.notnull === 1);
  if (userIdObligatorio) {
    database.exec(`
      PRAGMA foreign_keys=off;
      BEGIN;
      CREATE TABLE tickets_nueva (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        code        TEXT    NOT NULL UNIQUE,
        user_id     INTEGER REFERENCES reseller_users(id) ON DELETE CASCADE,
        guest_email TEXT,
        order_id    INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        subject     TEXT    NOT NULL,
        kind        TEXT    NOT NULL DEFAULT 'consulta',
        status      TEXT    NOT NULL DEFAULT 'abierto',
        created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
        updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO tickets_nueva (id, code, user_id, order_id, subject, kind, status, created_at, updated_at)
        SELECT id, code, user_id, order_id, subject, kind, status, created_at, updated_at FROM tickets;
      DROP TABLE tickets;
      ALTER TABLE tickets_nueva RENAME TO tickets;
      COMMIT;
      PRAGMA foreign_keys=on;
    `);
    database.exec("CREATE INDEX IF NOT EXISTS idx_tickets_user  ON tickets(user_id, updated_at DESC)");
    database.exec("CREATE INDEX IF NOT EXISTS idx_tickets_state ON tickets(status, updated_at DESC)");
  } else if (!ticketsInfo.some((c) => c.name === "guest_email")) {
    database.exec("ALTER TABLE tickets ADD COLUMN guest_email TEXT");
  }
  // Va después de rehacer la tabla: si se agregara antes, el rehacer la borra.
  if (!columns("tickets").has("access_key")) {
    database.exec("ALTER TABLE tickets ADD COLUMN access_key TEXT");
  }
  if (!columns("tickets").has("escalated_at")) {
    database.exec("ALTER TABLE tickets ADD COLUMN escalated_at TEXT");
  }
  database.exec("CREATE INDEX IF NOT EXISTS idx_tickets_order ON tickets(order_id)");

  // Índices que dependen de columnas agregadas por esta misma función. No
  // pueden vivir en schema.sql: ese archivo se ejecuta antes de migrar y sobre
  // una base ya existente la columna todavía no está, así que el CREATE INDEX
  // falla y se lleva puesto el arranque entero.
  database.exec(
    "CREATE INDEX IF NOT EXISTS idx_products_level ON products(platform, service_type, level)",
  );
  database.exec(
    "CREATE INDEX IF NOT EXISTS idx_orders_reseller ON orders(reseller_user_id, id DESC)",
  );
  database.exec(
    "CREATE INDEX IF NOT EXISTS idx_ps_provider ON provider_services(provider, platform, provider_enabled)",
  );

  // La fecha de término no existía: para los pedidos que ya estaban
  // entregados se recupera del historial, que es donde quedó anotado el
  // cambio de estado. Sin esto, un pedido viejo entraría con la garantía
  // corriendo desde cero.
  if (columns("orders").has("completed_at")) {
    database.exec(`
      UPDATE orders SET completed_at = (
        SELECT MIN(e.created_at) FROM order_events e
         WHERE e.order_id = orders.id AND e.type IN ('completed', 'partial')
      )
      WHERE status IN ('completed', 'partial') AND completed_at IS NULL
    `);
    // Los que no dejaron rastro en el historial se anclan a su última
    // actualización: es lo más cercano que hay, y no inventa días de más.
    database.exec(`
      UPDATE orders SET completed_at = updated_at
       WHERE status IN ('completed', 'partial') AND completed_at IS NULL
    `);
  }

  // Las columnas nuevas quedan con su valor por defecto, que para los puntajes
  // de calidad sería mentira (todo 50/50, todo "default"). Las recalculamos a
  // partir del nombre del servicio, que es de donde salen igual.
  const quality = [
    "provider_services.refill_days", "provider_services.drop_score",
    "provider_services.speed_score", "provider_services.geo",
    "provider_services.variant", "provider_services.order_kind",
    "provider_services.start_minutes",
  ];
  if (added.some((column) => quality.includes(column))) {
    rescoreServices(database);
  }
}

/** Recalcula los puntajes y las clasificaciones de todos los servicios. */
export function rescoreServices(database: Database.Database = db): number {
  const rows = database
    .prepare("SELECT service_id, clean_name, name, service_type, avg_minutes, refill FROM provider_services")
    .all() as {
      service_id: number; clean_name: string; name: string;
      service_type: string; avg_minutes: number | null; refill: number;
    }[];

  const update = database.prepare(
    `UPDATE provider_services
        SET refill_days = ?, drop_score = ?, speed_score = ?, geo = ?, variant = ?,
            order_kind = ?, start_minutes = ?
      WHERE service_id = ?`,
  );

  const apply = database.transaction(() => {
    for (const row of rows) {
      const name = row.clean_name || row.name || "";
      const days = refillDaysFromName(name);
      update.run(
        days,
        dropScore(name, days || (row.refill ? 30 : 0)),
        speedScore(name, row.avg_minutes),
        detectGeo(name),
        detectVariant(name),
        detectOrderKind(name, row.service_type),
        startMinutesFromName(name),
        row.service_id,
      );
    }
  });
  apply();
  return rows.length;
}

export const db: Database.Database = globalThis.__tsDb ?? open();
if (process.env.NODE_ENV !== "production") globalThis.__tsDb = db;

export function all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  return db.prepare(sql).all(...(params as never[])) as T[];
}

export function get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
  return db.prepare(sql).get(...(params as never[])) as T | undefined;
}

export function run(sql: string, params: unknown[] = []) {
  return db.prepare(sql).run(...(params as never[]));
}
