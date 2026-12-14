import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { sanitizePublicRide } from '../src/modules/rides/rides.privacy.ts';

test('public ride sanitizer removes driver phone fields', () => {
  const safeRide = sanitizePublicRide({
    id: 'ride-1',
    driver_name: 'Test Driver',
    driver_phone: '+10000000000',
    phone: '+10000000000',
  });

  assert.equal(Object.hasOwn(safeRide, 'driver_phone'), false);
  assert.equal(Object.hasOwn(safeRide, 'phone'), false);
  assert.equal(safeRide.driver_name, 'Test Driver');
});

test('ride repository public queries do not select driver phone', async () => {
  const source = await readFile(
    new URL('../src/modules/rides/rides.repository.ts', import.meta.url),
    'utf8',
  );

  assert.equal(source.includes('u.phone AS driver_phone'), false);
});

test('authorized booking queries retain driver phone access', async () => {
  const source = await readFile(
    new URL('../src/modules/bookings/bookings.repository.ts', import.meta.url),
    'utf8',
  );

  assert.equal(source.includes('d.phone AS driver_phone'), true);
});
