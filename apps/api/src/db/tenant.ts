import { Pool, PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Transaction wrapper that reuses pool connection
async function withTransaction<T>(fn: (db: ReturnType<typeof drizzle>) => Promise<T>): Promise<T> {
  const client: PoolClient = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(drizzle(client));
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function withTenant<T>(
  tenantId: string,
  userId: string,
  fn: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  return withTransaction(async (tx) => {
    await tx.execute(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
    await tx.execute(`SELECT set_config('app.user_id', $1, true)`, [userId]);
    return fn(tx);
  });
}

export async function withUserOnly<T>(
  userId: string,
  fn: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  return withTransaction(async (tx) => {
    await tx.execute(`SELECT set_config('app.user_id', $1, true)`, [userId]);
    return fn(tx);
  });
}

export { pool };