import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * The one place a Postgres connection is opened. Every read and mutation in the
 * app flows through this Drizzle instance — components never import `postgres`
 * or construct their own client (see CLAUDE.md: "All DB access lives behind
 * this package's query layer").
 *
 * The connection is created lazily on first use, not at import time, so build
 * tooling (e.g. `next build`) can import this module without a live database.
 */

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and configure it.');
  }
  return url;
}

/** Low-level postgres.js client. Exported for the migrator; app code uses `db`. */
export function createConnection(url: string = requireDatabaseUrl()): postgres.Sql {
  return postgres(url, { max: 10, idle_timeout: 60 });
}

export type Database = ReturnType<typeof drizzle<typeof schema>>;

// Kept on `globalThis`: a dev server re-evaluates this module on every hot reload,
// and a module-level variable would leak a pool each time until Postgres refuses
// new connections.
const shared = globalThis as typeof globalThis & { __radionaDb?: Database };

function getDb(): Database {
  shared.__radionaDb ??= drizzle(createConnection(), { schema });
  return shared.__radionaDb;
}

/**
 * Lazy proxy over the Drizzle client: no connection is made until the first
 * query. Usage is identical to a normal Drizzle instance (`db.query.*`,
 * `db.insert(...)`, `db.transaction(...)`).
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const real = getDb();
    const value = Reflect.get(real as object, prop, receiver);
    return typeof value === 'function'
      ? (value as (...args: unknown[]) => unknown).bind(real)
      : value;
  },
});
