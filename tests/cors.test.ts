import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';

process.env.NODE_ENV = 'production';

const { createApp } = await import('../src/app.ts');

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const server = createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test('production origin receives CORS preflight headers', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/rides`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://13.201.141.23',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type,authorization',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      'https://13.201.141.23',
    );
    assert.match(
      response.headers.get('access-control-allow-methods') ?? '',
      /POST/,
    );
  });
});

test('production origin receives CORS headers on actual requests', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/rides`, {
      headers: { Origin: 'https://13.201.141.23' },
    });

    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      'https://13.201.141.23',
    );
  });
});

test('unauthorized cross-origin is rejected', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/rides`, {
      headers: { Origin: 'https://attacker.example' },
    });

    assert.equal(response.status, 403);
  });
});
