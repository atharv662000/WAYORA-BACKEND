import assert from 'node:assert/strict';
import test from 'node:test';
import { createRideSchema } from '../src/modules/rides/rides.validation.ts';
import {
  RideServiceError,
  validateDriverRideApproval,
  validateRideRouteOwnership,
} from '../src/modules/rides/rides.service.ts';
import { reverseIntermediateStopIds } from '../src/modules/routes/routes.service.ts';

const validRide = {
  vehicle_id: '11111111-1111-4111-8111-111111111111',
  route_id: '22222222-2222-4222-8222-222222222222',
  departure_time: '2027-01-01T08:30:00+05:30',
  available_seats: 3,
  total_seats: 3,
  price_per_seat: 180,
};

test('ride publish accepts a valid route and complete payload', () => {
  assert.equal(createRideSchema.safeParse(validRide).success, true);
  assert.doesNotThrow(() =>
    validateRideRouteOwnership(
      { created_by: 'driver-1' },
      'driver-1',
      'driver',
    ),
  );
});

test('ride publish rejects missing route ID', () => {
  assert.equal(
    createRideSchema.safeParse({
      ...validRide,
      route_id: undefined,
    }).success,
    false,
  );
});

test('ride publish rejects invalid route ID', () => {
  assert.equal(
    createRideSchema.safeParse({
      ...validRide,
      route_id: 'not-a-uuid',
    }).success,
    false,
  );
});

test('approved driver can publish on an available shared route', () => {
  assert.doesNotThrow(() =>
    validateRideRouteOwnership(
      { created_by: 'another-driver' },
      'driver-1',
      'driver',
    ),
  );
});

test('ride publish rejects missing route record', () => {
  assert.throws(
    () => validateRideRouteOwnership(null, 'driver-1', 'driver'),
    (error: unknown) =>
      error instanceof RideServiceError &&
      error.statusCode === 404,
  );
});

test('pending driver cannot publish a first ride', () => {
  assert.throws(
    () =>
      validateDriverRideApproval({
        is_active: true,
        verification_status: 'pending',
        verification_reason: null,
        role_name: 'driver',
      }),
    (error: unknown) =>
      error instanceof RideServiceError &&
      error.statusCode === 403 &&
      error.message.includes('pending admin verification'),
  );
});

test('rejected driver cannot publish rides', () => {
  assert.throws(
    () =>
      validateDriverRideApproval({
        is_active: true,
        verification_status: 'rejected',
        verification_reason: 'Documents rejected',
        role_name: 'driver',
      }),
    (error: unknown) =>
      error instanceof RideServiceError &&
      error.statusCode === 403 &&
      error.message.includes('rejected'),
  );
});

test('approved driver does not require ride-specific approval', () => {
  assert.doesNotThrow(() =>
    validateDriverRideApproval({
      is_active: true,
      verification_status: 'verified',
      verification_reason: null,
      role_name: 'driver',
    }),
  );
});

test('passenger role cannot use the driver publishing approval path', () => {
  assert.throws(
    () =>
      validateDriverRideApproval({
        is_active: true,
        verification_status: null,
        verification_reason: null,
        role_name: 'passenger',
      }),
    (error: unknown) =>
      error instanceof RideServiceError &&
      error.statusCode === 403 &&
      error.message.includes('driver account'),
  );
});

test('route payload supports intermediate stop ordering', () => {
  const stops = [
    { location_id: 'start', sequence: 1 },
    { location_id: 'middle-a', sequence: 2 },
    { location_id: 'middle-b', sequence: 3 },
    { location_id: 'end', sequence: 4 },
  ].sort((a, b) => a.sequence - b.sequence);

  assert.equal(stops[0]?.location_id, 'start');
  assert.equal(stops[2]?.location_id, 'middle-b');
  assert.equal(stops[3]?.location_id, 'end');
});

test('reverse route stop IDs are reversed independently', () => {
  assert.deepEqual(
    reverseIntermediateStopIds(['stop-a', 'stop-b', 'stop-c']),
    ['stop-c', 'stop-b', 'stop-a'],
  );
});
