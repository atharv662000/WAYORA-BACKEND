import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { SERVER_HOST } from '../src/server.binding.ts';

test('HTTP server binding uses loopback only', () => {
  assert.equal(SERVER_HOST, '127.0.0.1');
});

test('server passes loopback host to Express listen', async () => {
  const source = await readFile(
    new URL('../src/server.ts', import.meta.url),
    'utf8',
  );

  assert.match(
    source,
    /app\.listen\(env\.PORT,\s*SERVER_HOST,/,
  );
  assert.equal(source.includes('app.listen(env.PORT)'), false);
});
