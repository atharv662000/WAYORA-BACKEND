import { findAllLocations, insertLocation } from './locations.repository.js';
import type { CreateLocationInput } from './locations.types.js';

export async function createLocationService(input: CreateLocationInput) {
  const normalizedInput =
    input.name.trim().toLowerCase() === 'osmanabad'
      ? { ...input, name: 'Dharashiv' }
      : input;
  return insertLocation(normalizedInput);
}

export async function getLocationsService() {
  return findAllLocations();
}
