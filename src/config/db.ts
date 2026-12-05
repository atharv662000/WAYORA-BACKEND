import { Pool } from 'pg';
import { env } from './env.js';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.PG_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  ssl: env.PG_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

export async function checkDatabaseHealth(): Promise<{ latencyMs: number }> {
  const start = Date.now();
  await pool.query('SELECT 1 AS ok');
  return { latencyMs: Date.now() - start };
}

export async function closeDatabasePool(): Promise<void> {
  await pool.end();
}
