import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  executeMigrationTransaction,
  stripMigrationTransactionWrapper,
} from '../src/database/migration-sql.ts';

const migrationsDir = fileURLToPath(
  new URL('../src/database/migrations/', import.meta.url),
);

test('strips migration 008 wrappers while preserving its repair logic', () => {
  const rawSql = fs.readFileSync(
    path.join(migrationsDir, '008_legacy_route_ownership_verification.sql'),
    'utf8',
  );
  const sql = stripMigrationTransactionWrapper(rawSql);

  assert.match(sql, /^DO \$\$/);
  assert.match(sql, /\nBEGIN\n/);
  assert.match(sql, /UPDATE routes\s+SET created_by = fallback_admin_id/);
  assert.doesNotMatch(sql, /^\s*BEGIN\s*;/i);
  assert.doesNotMatch(sql, /^\s*COMMIT\s*;\s*$/im);
});

test('strips migration 009 wrappers without changing its schema statements', () => {
  const rawSql = fs.readFileSync(
    path.join(migrationsDir, '009_booking_route_segments.sql'),
    'utf8',
  );
  const sql = stripMigrationTransactionWrapper(rawSql);

  assert.match(sql, /ADD COLUMN IF NOT EXISTS pickup_id UUID/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS drop_id UUID/);
  assert.match(sql, /REFERENCES locations\(id\) ON DELETE SET NULL/);
  assert.doesNotMatch(sql, /^\s*BEGIN\s*;/i);
  assert.doesNotMatch(sql, /^\s*COMMIT\s*;\s*$/im);
});

test('commits migration SQL and its ledger entry in one transaction', async () => {
  const calls: Array<{ text: string; values?: string[] }> = [];
  const query = async (text: string, values?: string[]) => {
    calls.push({ text, values });
  };

  await executeMigrationTransaction(query, 'test_migration.sql', 'BEGIN;\nSELECT 1;\nCOMMIT;');

  assert.deepEqual(calls.map(({ text }) => text), [
    'BEGIN',
    'SELECT 1;',
    'INSERT INTO schema_migrations(name) VALUES($1) ON CONFLICT (name) DO NOTHING',
    'COMMIT',
  ]);
  assert.deepEqual(calls[2].values, ['test_migration.sql']);
});

test('rolls back migration SQL without recording it when execution fails', async () => {
  const calls: string[] = [];
  const migrationFailure = new Error('migration failed');
  const query = async (text: string) => {
    calls.push(text);
    if (text === 'SELECT 1;') throw migrationFailure;
  };

  await assert.rejects(
    executeMigrationTransaction(query, 'test_migration.sql', 'BEGIN;\nSELECT 1;\nCOMMIT;'),
    (error: unknown) => error === migrationFailure,
  );
  assert.deepEqual(calls, ['BEGIN', 'SELECT 1;', 'ROLLBACK']);
});
