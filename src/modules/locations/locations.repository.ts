import { pool } from '../../config/db.js';
import type { CreateLocationInput, LocationRecord } from './locations.types.js';

export async function insertLocation(
  input: CreateLocationInput,
): Promise<LocationRecord> {
  const result = await pool.query<LocationRecord>(
    `INSERT INTO locations (name, city, state, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      input.name,
      input.city ?? null,
      input.state ?? null,
      input.latitude ?? null,
      input.longitude ?? null,
    ],
  );

  return result.rows[0]!;
}

export async function findAllLocations() {
  const result = await pool.query<LocationRecord>(
    'SELECT * FROM locations ORDER BY name ASC',
  );

  return {
    count: result.rowCount,
    locations: result.rows,
  };
}
