import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

test('core locations migration is idempotent and uses no coordinates', async () => {
  const source = await readFile(
    new URL('../src/database/migrations/010_seed_core_locations.sql', import.meta.url),
    'utf8',
  );

  for (const name of ['Latur', 'Ausa', 'Ujni', 'Dharashiv']) {
    assert.match(source, new RegExp(`SELECT '${name}'`));
  }
  assert.doesNotMatch(source, /\bLATITUDE\s*[,=]\s*[0-9.-]+/i);
  assert.match(source, /NULL,\s*NULL/);
  assert.match(source, /NOT EXISTS/);
});

test('locations migration avoids Osmanabad as a separate location', async () => {
  const source = await readFile(
    new URL('../src/database/migrations/010_seed_core_locations.sql', import.meta.url),
    'utf8',
  );

  assert.match(source, /dharashiv', 'osmanabad/);
});
