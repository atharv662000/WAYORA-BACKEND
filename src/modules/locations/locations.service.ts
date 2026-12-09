import { findAllLocations, insertLocation } from './locations.repository.js';
import type { CreateLocationInput } from './locations.types.js';

export async function createLocationService(input: CreateLocationInput) {
  return insertLocation(input);
}

export async function getLocationsService() {
  return findAllLocations();
}
