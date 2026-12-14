import assert from 'node:assert/strict';
import test from 'node:test';
import type { RequestHandler } from 'express';
import { createRateLimit } from '../src/middleware/rateLimit.middleware.ts';

function invoke(
  middleware: RequestHandler,
  ip: string,
) {
  let statusCode = 200;
  let body: unknown;
  const headers = new Map<string, string>();

  const req = {
    ip,
    socket: { remoteAddress: ip },
  } as never;

  const res = {
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return this;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  } as never;

  let nextCalled = false;
  middleware(req, res, () => {
    nextCalled = true;
  });

  return { statusCode, body, headers, nextCalled };
}

test('login limiter allows requests below limit', () => {
  let now = 1_000;
  const limiter = createRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts.',
    now: () => now,
  });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const result = invoke(limiter, '192.0.2.10');
    assert.equal(result.nextCalled, true);
  }
});

test('login limiter returns 429 above configured limit', () => {
  let now = 1_000;
  const limiter = createRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many login attempts.',
    now: () => now,
  });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    invoke(limiter, '192.0.2.11');
  }

  const blocked = invoke(limiter, '192.0.2.11');
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.headers.get('Retry-After'), '900');
  assert.equal(
    (blocked.body as { message: string }).message,
    'Too many login attempts.',
  );
});

test('separate IP addresses have separate limits', () => {
  const limiter = createRateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many registration attempts.',
  });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    invoke(limiter, '192.0.2.20');
  }

  const blocked = invoke(limiter, '192.0.2.20');
  const allowed = invoke(limiter, '192.0.2.21');

  assert.equal(blocked.statusCode, 429);
  assert.equal(allowed.nextCalled, true);
});

test('fixed window expires and allows a legitimate retry', () => {
  let now = 1_000;
  const limiter = createRateLimit({
    windowMs: 1_000,
    max: 1,
    message: 'Try again later.',
    now: () => now,
  });

  assert.equal(invoke(limiter, '192.0.2.30').nextCalled, true);
  assert.equal(invoke(limiter, '192.0.2.30').statusCode, 429);

  now += 1_001;
  assert.equal(invoke(limiter, '192.0.2.30').nextCalled, true);
});
