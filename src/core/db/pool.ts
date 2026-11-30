import { Pool, type QueryResult, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __bitafacilPgPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("TU_CONTRASENA"));
}

function shouldUseSsl(connectionString: string): boolean {
  if (process.env.DATABASE_SSL === "true") return true;
  if (process.env.DATABASE_SSL === "false") return false;
  // Activa SSL automáticamente para Supabase o hosts remotos
  return (
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("sslmode=require")
  );
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL no está configurada. Crea .env.local usando .env.example."
    );
  }

  if (!globalThis.__bitafacilPgPool) {
    globalThis.__bitafacilPgPool = new Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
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
        "DATABASE_URL no configurada aún. Puedes usar Modo Demo o configurar .env.local.",
    };
  }

  try {
    const dbRes = await query<{ current_database: string }>(
      "SELECT current_database()"
    );
    const tablesRes = await query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'users'
      ) AS exists`
    );

    const databaseName = dbRes.rows[0]?.current_database ?? null;
    const schemaReady = Boolean(tablesRes.rows[0]?.exists);

    return {
      connected: true,
      configured: true,
      databaseName,
      schemaReady,
      message: schemaReady
        ? `Conectado a PostgreSQL (${databaseName})`
        : `Conectado a ${databaseName}, pero falta ejecutar database/01_schema.sql en DBeaver.`,
    };
  } catch (error) {
    const errMsg =
      error instanceof Error ? error.message : "Error desconocido de conexión";
    return {
      connected: false,
      configured: true,
      databaseName: null,
      schemaReady: false,
      message: `No se pudo conectar a PostgreSQL: ${errMsg}`,
    };
  }
}
