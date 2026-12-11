import assert from 'node:assert/strict';
import test from 'node:test';
import { createBookingSchema } from '../src/modules/bookings/bookings.validation.ts';
import { isValidBookingSegment } from '../src/modules/bookings/booking-segment.ts';

const start = '11111111-1111-4111-8111-111111111111';
const middle = '22222222-2222-4222-8222-222222222222';
const end = '33333333-3333-4333-8333-333333333333';
const outside = '44444444-4444-4444-8444-444444444444';
const route = {
  startLocationId: start,
  endLocationId: end,
  middleStops: [{ location_id: middle, stop_order: 1 }],
};

test('booking requests accept a complete route segment', () => {
  assert.equal(
    createBookingSchema.safeParse({
      ride_id: start,
      seats_booked: 1,
      pickup_id: start,
      drop_id: middle,
    }).success,
    true,
  );
});

test('booking requests accept legacy full-route bookings without segment IDs', () => {
  assert.equal(
    createBookingSchema.safeParse({
      ride_id: start,
      seats_booked: 1,
    }).success,
    true,
  );
});

test('booking requests reject partial or malformed segment selections', () => {
  assert.equal(
    createBookingSchema.safeParse({
      ride_id: start,
      seats_booked: 1,
      pickup_id: start,
    }).success,
    false,
  );
  assert.equal(
    createBookingSchema.safeParse({
      ride_id: start,
      seats_booked: 1,
      pickup_id: 'not-a-uuid',
      drop_id: end,
    }).success,
    false,
  );
});

test('booking segment validation requires route stops in forward order', () => {
  assert.equal(
    isValidBookingSegment({ ...route, pickupId: start, dropId: middle }),
    true,
  );
  assert.equal(
    isValidBookingSegment({ ...route, pickupId: middle, dropId: end }),
    true,
  );
  assert.equal(
    isValidBookingSegment({ ...route, pickupId: end, dropId: middle }),
    false,
  );
  assert.equal(
    isValidBookingSegment({ ...route, pickupId: start, dropId: outside }),
    false,
  );
});
