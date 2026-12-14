import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  canUserViewReview,
  ReviewServiceError,
} from '../src/modules/reviews/reviews.service.ts';
import { getReviewById } from '../src/modules/reviews/reviews.controller.ts';
import { uuidSchema } from '../src/modules/reviews/reviews.validation.ts';

const review = {
  passenger_id: 'passenger-1',
  driver_id: 'driver-1',
};

test('review owner can view an individual review', () => {
  assert.equal(canUserViewReview(review, 'passenger-1', 'passenger'), true);
});

test('review recipient can view an individual review', () => {
  assert.equal(canUserViewReview(review, 'driver-1', 'driver'), true);
});

test('unauthorized user cannot view an individual review', () => {
  assert.equal(canUserViewReview(review, 'other-user', 'passenger'), false);
});

test('admin can view an individual review', () => {
  assert.equal(canUserViewReview(review, 'admin-1', 'admin'), true);
});

test('invalid review ID is rejected by validation', () => {
  assert.equal(uuidSchema.safeParse('not-a-uuid').success, false);
});

test('review detail controller requires authentication', async () => {
  const statusCodes: number[] = [];
  const res = {
    status(code: number) {
      statusCodes.push(code);
      return this;
    },
    json(payload: unknown) {
      assert.equal(statusCodes[0], 401);
      assert.deepEqual(payload, {
        status: 'error',
        message: 'Authentication required.',
      });
      return this;
    },
  };

  await getReviewById(
    { authUser: undefined, params: { id: '11111111-1111-4111-8111-111111111111' } } as never,
    res as never,
  );
});

test('review routes use authentication middleware for individual details', async () => {
  const source = await readFile(
    new URL('../src/modules/reviews/reviews.routes.ts', import.meta.url),
    'utf8',
  );
  assert.match(
    source,
    /reviewRouter\.get\('\/:id', requireAuth, getReviewById\)/,
  );
});

test('forbidden review access uses an authorization error', () => {
  const error = new ReviewServiceError(
    403,
    'You are not authorized to view this review.',
  );
  assert.equal(error.statusCode, 403);
});
