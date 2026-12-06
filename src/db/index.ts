import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgPool: Pool | undefined;
};

const rawDatabaseUrl = (
  process.env.DATABASE_URL ??
  "postgresql://teranga:teranga_dev_secret@localhost:5432/teranga_scool"
)
  .trim()
  .replace(/^["']|["']$/g, "");

export const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: rawDatabaseUrl,
    max: Number(process.env.DATABASE_POOL_MAX ?? 15),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
