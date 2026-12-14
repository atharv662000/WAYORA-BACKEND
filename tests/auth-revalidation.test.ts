import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { createRequireAuth } from '../src/middleware/auth.middleware.ts';
import { env } from '../src/config/env.ts';

const secret = env.JWT_SECRET;

function createResponse() {
  const result: { statusCode?: number; body?: unknown } = {};
  const res = {
    status(code: number) {
      result.statusCode = code;
      return this;
    },
    json(body: unknown) {
      result.body = body;
      return this;
    },
  };
  return { res: res as never, result };
}

function createRequest(token: string) {
  return {
    headers: { authorization: `Bearer ${token}` },
  } as never;
}

async function waitForAsyncMiddleware(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

test('valid active user is revalidated and allowed', async () => {
  const token = jwt.sign({ role: 'passenger' }, secret, {
    subject: 'active-user',
    expiresIn: '5m',
  });
  let nextCalled = false;
  const middleware = createRequireAuth(async () => ({
    id: 'active-user',
    is_active: true,
    verification_status: null,
    role_name: 'passenger',
  }));
  const { res, result } = createResponse();

  await new Promise<void>((resolve) => {
    middleware(createRequest(token), res, () => {
      nextCalled = true;
      resolve();
    });
  });

  assert.equal(nextCalled, true);
  assert.equal(result.statusCode, undefined);
});

test('deleted user is rejected', async () => {
  const token = jwt.sign({ role: 'passenger' }, secret, {
    subject: 'deleted-user',
    expiresIn: '5m',
  });
  const middleware = createRequireAuth(async () => null);
  const { res, result } = createResponse();

  middleware(createRequest(token), res, () => undefined);
  await waitForAsyncMiddleware();

  assert.equal(result.statusCode, 401);
});

test('inactive user is rejected', async () => {
  const token = jwt.sign({ role: 'passenger' }, secret, {
    subject: 'inactive-user',
    expiresIn: '5m',
  });
  const middleware = createRequireAuth(async () => ({
    id: 'inactive-user',
    is_active: false,
    verification_status: null,
    role_name: 'passenger',
  }));
  const { res, result } = createResponse();

  middleware(createRequest(token), res, () => undefined);
  await waitForAsyncMiddleware();

  assert.equal(result.statusCode, 403);
});

test('suspended driver is rejected', async () => {
  const token = jwt.sign({ role: 'driver' }, secret, {
    subject: 'suspended-driver',
    expiresIn: '5m',
  });
  const middleware = createRequireAuth(async () => ({
    id: 'suspended-driver',
    is_active: true,
    verification_status: 'suspended',
    role_name: 'driver',
  }));
  const { res, result } = createResponse();

  middleware(createRequest(token), res, () => undefined);
  await waitForAsyncMiddleware();

  assert.equal(result.statusCode, 403);
});

test('changed role is rejected', async () => {
  const token = jwt.sign({ role: 'passenger' }, secret, {
    subject: 'role-changed-user',
    expiresIn: '5m',
  });
  const middleware = createRequireAuth(async () => ({
    id: 'role-changed-user',
    is_active: true,
    verification_status: null,
    role_name: 'admin',
  }));
  const { res, result } = createResponse();

  middleware(createRequest(token), res, () => undefined);
  await waitForAsyncMiddleware();

  assert.equal(result.statusCode, 403);
});

test('invalid and expired JWTs are rejected', async () => {
  const middleware = createRequireAuth(async () => null);

  for (const token of [
    'invalid-token',
    jwt.sign({ role: 'passenger' }, secret, {
      subject: 'expired-user',
      expiresIn: '-1m',
    }),
  ]) {
    const { res, result } = createResponse();
    middleware(createRequest(token), res, () => undefined);
    await waitForAsyncMiddleware();
    assert.equal(result.statusCode, 401);
  }
});
