import { pool } from '../../config/db.js';
import type { CreateLocationInput, LocationRecord } from './locations.types.js';

export async function insertLocation(
  input: CreateLocationInput,
): Promise<LocationRecord> {
  const normalizedName =
    input.name.trim().toLowerCase() === 'osmanabad'
      ? 'Dharashiv'
      : input.name.trim();
  const existing = await pool.query<LocationRecord>(
    `SELECT * FROM locations
     WHERE LOWER(BTRIM(name)) = LOWER(BTRIM($1))
        OR ($1 = 'Dharashiv' AND LOWER(BTRIM(name)) = 'osmanabad')
     LIMIT 1`,
    [normalizedName],
  );
  if (existing.rows[0]) {
    return existing.rows[0];
  }

  const result = await pool.query<LocationRecord>(
    `INSERT INTO locations (name, city, state, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      normalizedName,
      input.city ?? normalizedName,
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
