import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createConnection } from './client';

/**
 * Applies all pending migrations from `packages/db/migrations`. Run on container
 * start (see docker/Dockerfile, `web` target) and via `pnpm db:migrate`
 * locally. Uses a
 * dedicated single connection so it can close cleanly and exit.
 */
async function main(): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  const migrationsFolder = resolve(here, '../migrations');

  const sql = createConnection(process.env.DATABASE_URL ?? undefined);
  const database = drizzle(sql);

  console.log(`Running migrations from ${migrationsFolder} ...`);
  await migrate(database, { migrationsFolder });
  console.log('Migrations complete.');

  await sql.end();
}

main().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exitCode = 1;
});
