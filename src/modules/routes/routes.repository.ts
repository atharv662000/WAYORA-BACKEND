
import { pool } from '../../config/db.js';
import type {
  CreateRouteInput,
  CreateRouteStopInput,
  RouteActor,
  RouteRecord,
  RouteStopRecord,
  UpdateRouteInput,
} from './routes.types.js';

export async function insertRoute(
  input: CreateRouteInput,
  createdBy: string,
): Promise<RouteRecord> {
  const result = await pool.query<RouteRecord>(
    `INSERT INTO routes
      (name, start_location_id, end_location_id, distance_km, estimated_minutes, active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      input.name ?? null,
      input.start_location_id,
      input.end_location_id,
      input.distance_km ?? null,
      input.estimated_minutes ?? null,
      input.active ?? true,
      createdBy,
    ],
  );

  return result.rows[0]!;
}

export async function createRoutePairTransaction(
  input: CreateRouteInput,
  createdBy: string,
): Promise<{ forward: RouteRecord; reverse: RouteRecord | null; duplicateReverse: boolean }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const forwardExists = await client.query(
      `SELECT id FROM routes
       WHERE start_location_id = $1 AND end_location_id = $2
       LIMIT 1`,
      [input.start_location_id, input.end_location_id],
    );
    if ((forwardExists.rowCount ?? 0) > 0) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('A forward route with these endpoints already exists.'), {
        statusCode: 409,
      });
    }

    const locationResult = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM locations
       WHERE id = ANY($1::uuid[])`,
      [[
        input.start_location_id,
        input.end_location_id,
        ...(input.intermediate_stop_ids ?? []),
      ]],
    );
    const locationIds = new Set(locationResult.rows.map((row) => row.id));
    const requiredIds = [
      input.start_location_id,
      input.end_location_id,
      ...(input.intermediate_stop_ids ?? []),
    ];
    if (requiredIds.some((id) => !locationIds.has(id))) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('One or more route locations do not exist.'), {
        statusCode: 400,
      });
    }

    const forwardResult = await client.query<RouteRecord>(
      `INSERT INTO routes
        (name, start_location_id, end_location_id, distance_km, estimated_minutes, active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        input.name ?? null,
        input.start_location_id,
        input.end_location_id,
        input.distance_km ?? null,
        input.estimated_minutes ?? null,
        input.active ?? true,
        createdBy,
      ],
    );
    const forward = forwardResult.rows[0]!;

    for (const [index, locationId] of (input.intermediate_stop_ids ?? []).entries()) {
      await client.query(
        `INSERT INTO route_stops (route_id, location_id, stop_order)
         VALUES ($1, $2, $3)`,
        [forward.id, locationId, index + 1],
      );
    }

    let reverse: RouteRecord | null = null;
    let duplicateReverse = false;
    if (input.create_reverse) {
      const reverseExists = await client.query(
        `SELECT id FROM routes
         WHERE start_location_id = $1 AND end_location_id = $2
         LIMIT 1`,
        [input.end_location_id, input.start_location_id],
      );
      if ((reverseExists.rowCount ?? 0) > 0) {
        duplicateReverse = true;
      } else {
        const reverseLocationNames = new Map(
          locationResult.rows.map((row) => [row.id, row.name]),
        );
        const reverseName =
          `${reverseLocationNames.get(input.end_location_id) ?? 'Destination'} → ` +
          `${reverseLocationNames.get(input.start_location_id) ?? 'Start'}`;
        const reverseResult = await client.query<RouteRecord>(
          `INSERT INTO routes
            (name, start_location_id, end_location_id, distance_km, estimated_minutes, active, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            reverseName,
            input.end_location_id,
            input.start_location_id,
            input.distance_km ?? null,
            input.estimated_minutes ?? null,
            input.active ?? true,
            createdBy,
          ],
        );
        reverse = reverseResult.rows[0]!;

        const reversedStops = [...(input.intermediate_stop_ids ?? [])].reverse();
        for (const [index, locationId] of reversedStops.entries()) {
          await client.query(
            `INSERT INTO route_stops (route_id, location_id, stop_order)
             VALUES ($1, $2, $3)`,
            [reverse.id, locationId, index + 1],
          );
        }
      }
    }

    await client.query('COMMIT');
    return { forward, reverse, duplicateReverse };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function createReverseRouteTransaction(
  routeId: string,
  createdBy: string,
): Promise<{ route: RouteRecord; created: boolean }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const forwardResult = await client.query<RouteRecord & {
      start_name: string | null;
      end_name: string | null;
    }>(
      `SELECT r.*,
              sl.name AS start_name,
              el.name AS end_name
       FROM routes r
       LEFT JOIN locations sl ON sl.id = r.start_location_id
       LEFT JOIN locations el ON el.id = r.end_location_id
       WHERE r.id = $1
       FOR UPDATE OF r`,
      [routeId],
    );
    if ((forwardResult.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('Route not found.'), { statusCode: 404 });
    }

    const forward = forwardResult.rows[0]!;
    if (!forward.start_location_id || !forward.end_location_id) {
      await client.query('ROLLBACK');
      throw Object.assign(
        new Error('The route must have both start and destination locations.'),
        { statusCode: 400 },
      );
    }

    const reverseExists = await client.query(
      `SELECT id FROM routes
       WHERE start_location_id = $1 AND end_location_id = $2
       LIMIT 1`,
      [forward.end_location_id, forward.start_location_id],
    );
    if ((reverseExists.rowCount ?? 0) > 0) {
      await client.query('ROLLBACK');
      throw Object.assign(
        new Error('The reverse route already exists. A duplicate was not created.'),
        { statusCode: 409 },
      );
    }

    const reverseName =
      `${forward.end_name || 'Destination'} → ${forward.start_name || 'Start'}`;
    const reverseResult = await client.query<RouteRecord>(
      `INSERT INTO routes
        (name, start_location_id, end_location_id, distance_km, estimated_minutes, active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        reverseName,
        forward.end_location_id,
        forward.start_location_id,
        forward.distance_km,
        forward.estimated_minutes,
        true,
        createdBy,
      ],
    );
    const reverse = reverseResult.rows[0]!;

    const intermediateStops = await client.query<{ location_id: string }>(
      `SELECT location_id
       FROM route_stops
       WHERE route_id = $1
       ORDER BY stop_order ASC`,
      [routeId],
    );
    const reversedStops = [...intermediateStops.rows].reverse();
    for (const [index, stop] of reversedStops.entries()) {
      await client.query(
        `INSERT INTO route_stops (route_id, location_id, stop_order)
         VALUES ($1, $2, $3)`,
        [reverse.id, stop.location_id, index + 1],
      );
    }

    await client.query('COMMIT');
    return { route: reverse, created: true };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function findAllRoutes(actor: RouteActor): Promise<RouteRecord[]> {
  const result = await pool.query<RouteRecord>(
    `SELECT
       r.*,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM routes r
     LEFT JOIN locations sl ON sl.id = r.start_location_id
     LEFT JOIN locations el ON el.id = r.end_location_id
     ORDER BY r.created_at DESC`,
  );

  return result.rows;
}

export async function findRouteById(id: string): Promise<RouteRecord | null> {
  const result = await pool.query<RouteRecord>(
    `SELECT
       r.*,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM routes r
     LEFT JOIN locations sl ON sl.id = r.start_location_id
     LEFT JOIN locations el ON el.id = r.end_location_id
     WHERE r.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function findRouteLocations(id: string) {
  const result = await pool.query<{
    start_location_id: string | null;
    end_location_id: string | null;
    created_by: string;
  }>(
    `SELECT start_location_id, end_location_id, created_by
     FROM routes
     WHERE id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function updateRouteById(
  id: string,
  input: UpdateRouteInput,
  actor: RouteActor,
): Promise<RouteRecord | null> {
  const result = await pool.query<RouteRecord>(
    `UPDATE routes
     SET
       name = COALESCE($1, name),
       start_location_id = COALESCE($2, start_location_id),
       end_location_id = COALESCE($3, end_location_id),
       distance_km = COALESCE($4, distance_km),
       estimated_minutes = COALESCE($5, estimated_minutes),
       active = COALESCE($6, active),
       updated_at = NOW()
     WHERE id = $7
       AND ($8 = 'admin' OR created_by = $9)
     RETURNING *`,
    [
      input.name ?? null,
      input.start_location_id ?? null,
      input.end_location_id ?? null,
      input.distance_km ?? null,
      input.estimated_minutes ?? null,
      input.active ?? null,
      id,
      actor.role,
      actor.id,
    ],
  );

  return result.rows[0] ?? null;
}

export async function updateRouteWithStops(
  id: string,
  input: UpdateRouteInput,
  actor: RouteActor,
): Promise<RouteRecord | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query<RouteRecord>(
      `UPDATE routes
       SET
         name = COALESCE($1, name),
         start_location_id = COALESCE($2, start_location_id),
         end_location_id = COALESCE($3, end_location_id),
         distance_km = COALESCE($4, distance_km),
         estimated_minutes = COALESCE($5, estimated_minutes),
         active = COALESCE($6, active),
         updated_at = NOW()
       WHERE id = $7
         AND ($8 = 'admin' OR created_by = $9)
       RETURNING *`,
      [
        input.name ?? null,
        input.start_location_id ?? null,
        input.end_location_id ?? null,
        input.distance_km ?? null,
        input.estimated_minutes ?? null,
        input.active ?? null,
        id,
        actor.role,
        actor.id,
      ],
    );
    if ((updated.rowCount ?? 0) === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    if (input.intermediate_stop_ids) {
      await client.query('DELETE FROM route_stops WHERE route_id = $1', [id]);
      for (const [index, locationId] of input.intermediate_stop_ids.entries()) {
        await client.query(
          `INSERT INTO route_stops (route_id, location_id, stop_order)
           VALUES ($1, $2, $3)`,
          [id, locationId, index + 1],
        );
      }
    }

    await client.query('COMMIT');
    return updated.rows[0]!;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteRouteById(
  id: string,
  actor: RouteActor,
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM routes
     WHERE id = $1
       AND ($2 = 'admin' OR created_by = $3)
     RETURNING id`,
    [id, actor.role, actor.id],
  );

  return (result.rowCount ?? 0) > 0;
}

export async function routeExistsById(id: string): Promise<boolean> {
  const result = await pool.query('SELECT id FROM routes WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function insertRouteStop(
  routeId: string,
  input: CreateRouteStopInput,
): Promise<RouteStopRecord> {
  const result = await pool.query<RouteStopRecord>(
    `INSERT INTO route_stops (route_id, location_id, stop_order)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [routeId, input.location_id, input.stop_order],
  );

  return result.rows[0]!;
}

export async function findRouteStopsByRouteId(
  routeId: string,
): Promise<RouteStopRecord[]> {
  const result = await pool.query<RouteStopRecord>(
    `SELECT
       rs.id,
       rs.route_id,
       rs.location_id,
       rs.stop_order,
       l.name AS location_name,
       l.city,
       l.state,
       l.latitude,
       l.longitude
     FROM route_stops rs
     JOIN locations l ON l.id = rs.location_id
     WHERE rs.route_id = $1
     ORDER BY rs.stop_order ASC`,
    [routeId],
  );

  return result.rows;
}

export async function deleteRouteStopById(
  stopId: string,
  routeId: string,
): Promise<boolean> {
  const result = await pool.query(
    'DELETE FROM route_stops WHERE id = $1 AND route_id = $2 RETURNING id',
    [stopId, routeId],
  );

  return (result.rowCount ?? 0) > 0;
}
