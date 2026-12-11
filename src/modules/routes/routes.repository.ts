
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
      (start_location_id, end_location_id, distance_km, estimated_minutes, created_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      input.start_location_id,
      input.end_location_id,
      input.distance_km ?? null,
      input.estimated_minutes ?? null,
      createdBy,
    ],
  );

  return result.rows[0]!;
}

export async function findAllRoutes(actor: RouteActor): Promise<RouteRecord[]> {
  if (actor.role === 'admin' || actor.role === 'passenger') {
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
     WHERE r.created_by = $1
     ORDER BY r.created_at DESC`,
    [actor.id],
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
       start_location_id = COALESCE($1, start_location_id),
       end_location_id = COALESCE($2, end_location_id),
       distance_km = COALESCE($3, distance_km),
       estimated_minutes = COALESCE($4, estimated_minutes)
     WHERE id = $5
       AND ($6 = 'admin' OR created_by = $7)
     RETURNING *`,
    [
      input.start_location_id ?? null,
      input.end_location_id ?? null,
      input.distance_km ?? null,
      input.estimated_minutes ?? null,
      id,
      actor.role,
      actor.id,
    ],
  );

  return result.rows[0] ?? null;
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
