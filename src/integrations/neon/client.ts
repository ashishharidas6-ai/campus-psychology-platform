import { neon } from "@neondatabase/serverless";

// Dual-database architecture: Supabase is the primary/write database; Neon is a
// best-effort read-only mirror used for analytics queries.
//
// The connection string is exposed to client code via VITE_NEON_DATABASE_URL.
// Only provision read-only credentials for this mirror — all writes go to
// Supabase and are mirrored to Neon on a best-effort basis (see neonSync.ts).
//
// The `neon` client from @neondatabase/serverless maintains its own internal
// connection pool, so the exported `neonSql` client is connection-pooled out of
// the box. When VITE_NEON_DATABASE_URL is not set (local dev without a Neon
// project), `neonSql` is null and all Neon operations degrade gracefully.

const NEON_DATABASE_URL = import.meta.env.VITE_NEON_DATABASE_URL;

export const neonSql = NEON_DATABASE_URL ? neon(NEON_DATABASE_URL) : null;

export function hasNeon(): boolean {
  return neonSql !== null;
}

export type NeonRow = Record<string, unknown>;

export async function neonQuery<T = NeonRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<T[]> {
  const sql = neonSql;
  if (!sql) return [];
  const rows = await sql(strings, ...values);
  return rows as T[];
}

export async function neonQueryOne<T = NeonRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<T | null> {
  const rows = await neonQuery<T>(strings, ...values);
  return rows.length ? rows[0] : null;
}

/**
 * Execute a raw SQL string with positional parameters against Neon.
 *
 * Used for queries that interpolate identifiers (table/column names) which
 * cannot be parameterized by the neon driver's tagged-template API.
 */
export async function neonRawQuery<T = NeonRow>(
  sqlText: string,
  params: unknown[] = []
): Promise<T[]> {
  const sql = neonSql;
  if (!sql) return [];
  const rows = await (sql as unknown as (
    text: string,
    ...values: unknown[]
  ) => Promise<T[]>)(sqlText, ...params);
  return rows;
}
