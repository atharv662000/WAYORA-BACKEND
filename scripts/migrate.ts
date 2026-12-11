import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/config/db.js';
import { executeMigrationTransaction } from '../src/database/migration-sql.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(scriptDir, '../src/database/migrations');

await pool.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`);

const files = fs.readdirSync(migrationsDir)
  .filter((name) => /^\d+_.*\.sql$/.test(name))
  .sort();

const lockClient = await pool.connect();
let migrationLockHeld = false;
try {
  await lockClient.query('SELECT pg_advisory_lock(hashtext($1))', ['wayora_database_migrations']);
  migrationLockHeld = true;

  for (const file of files) {
    const applied = await lockClient.query(
      'SELECT 1 FROM schema_migrations WHERE name=$1',
      [file],
    );
    if ((applied.rowCount ?? 0) > 0) continue;

    const rawSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await executeMigrationTransaction(
      (text, values) => lockClient.query(text, values),
      file,
      rawSql,
    );
    console.log(`Applied migration ${file}`);
  }
} finally {
  if (migrationLockHeld) {
    await lockClient.query('SELECT pg_advisory_unlock(hashtext($1))', ['wayora_database_migrations']);
  }
  lockClient.release();
  await pool.end();
}
