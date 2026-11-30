import { Pool, type PoolConfig, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __bitafacilPgPool: Pool | undefined;
}

function getConnectionString(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || url.includes("TU_CONTRASENA")) return null;
  return url;
}

function hasDiscreteConfig(): boolean {
  return Boolean(
    process.env.DB_HOST?.trim() &&
      process.env.DB_NAME?.trim() &&
      process.env.DB_USER?.trim()
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getConnectionString() || hasDiscreteConfig());
}

function shouldUseSsl(connectionString?: string | null): boolean {
  if (process.env.DATABASE_SSL === "true") return true;
  if (process.env.DATABASE_SSL === "false") return false;
  if (!connectionString) return false;
  // Activa SSL automáticamente para Supabase o hosts remotos
  return (
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("sslmode=require")
  );
}

function buildPoolConfig(): PoolConfig {
  const connectionString = getConnectionString();

  if (connectionString) {
    return {
      connectionString,
      ssl: shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    };
  }

  if (hasDiscreteConfig()) {
    return {
      host: process.env.DB_HOST!.trim(),
      port: Number(process.env.DB_PORT || "5432"),
      database: process.env.DB_NAME!.trim(),
      user: process.env.DB_USER!.trim(),
      password: process.env.DB_PASSWORD ?? "",
      ssl: shouldUseSsl(null) ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    };
  }

  throw new Error(
    "La base de datos no está configurada. Revisa tus variables en .env.local."
  );
}

export function getPool(): Pool {
  if (!globalThis.__bitafacilPgPool) {
    globalThis.__bitafacilPgPool = new Pool(buildPoolConfig());
  }

  return globalThis.__bitafacilPgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export interface DatabaseHealth {
  connected: boolean;
  configured: boolean;
  databaseName: string | null;
  schemaReady: boolean;
  message: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  if (!isDatabaseConfigured()) {
    return {
      connected: false,
      configured: false,
      databaseName: null,
      schemaReady: false,
      message:
        "Base de datos no configurada aún. Completa .env.local o usa Modo Demo.",
    };
  }

  try {
    const dbRes = await query<{ current_database: string }>(
      "SELECT current_database()"
    );
    const tablesRes = await query<{
      has_profes: boolean;
      has_preferencias: boolean;
    }>(
      `SELECT
        EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'profes'
        ) AS has_profes,
        EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'profe_preferencias'
        ) AS has_preferencias`
    );

    const databaseName = dbRes.rows[0]?.current_database ?? null;
    const hasProfes = Boolean(tablesRes.rows[0]?.has_profes);
    const hasPreferencias = Boolean(tablesRes.rows[0]?.has_preferencias);
    const schemaReady = hasProfes && hasPreferencias;

    return {
      connected: true,
      configured: true,
      databaseName,
      schemaReady,
      message: schemaReady
        ? `Conectado a PostgreSQL (${databaseName})`
        : hasProfes
        ? `Conectado a ${databaseName}, pero falta ejecutar el bloque final (ALTER + tablas complementarias) de database/01_schema.sql en DBeaver.`
        : `Conectado a ${databaseName}, pero falta ejecutar database/01_schema.sql en DBeaver.`,
    };
  } catch (error) {
    const rawMsg =
      error instanceof Error ? error.message : "Error desconocido de conexión";
    const friendlyMsg = rawMsg.includes("client password must be a string")
      ? "Falta colocar tu contraseña en DB_PASSWORD dentro de .env.local (y reiniciar npm run dev)."
      : `No se pudo conectar a PostgreSQL: ${rawMsg}`;
    return {
      connected: false,
      configured: true,
      databaseName: null,
      schemaReady: false,
      message: friendlyMsg,
    };
  }
}
