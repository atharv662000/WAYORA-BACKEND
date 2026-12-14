import { pool } from '../../config/db.js';
import type {
  CreateRideInput,
  ListRidesQuery,
  RideRecord,
  UpdateRideInput,
} from './rides.types.js';

export async function findDriverVerificationStatus(driverId: string) {
  const result = await pool.query<{
    id: string;
    is_active: boolean;
    is_verified: boolean;
    verification_status: string | null;
    verification_reason: string | null;
    role_name: string;
  }>(
    `SELECT u.id, u.is_active, u.is_verified, u.verification_status,
            u.verification_reason, r.role_name
     FROM users u
     JOIN user_roles r ON r.id = u.role_id
     WHERE u.id = $1
     LIMIT 1`,
    [driverId],
  );
  return result.rows[0] ?? null;
}

export async function findVehicleOwnerById(vehicleId: string) {
  const result = await pool.query<{ id: string; user_id: string }>(
    'SELECT id, user_id FROM vehicles WHERE id = $1',
    [vehicleId],
  );
  return result.rows[0] ?? null;
}

export async function routeExistsForRide(routeId: string): Promise<boolean> {
  const result = await pool.query('SELECT id FROM routes WHERE id = $1', [
    routeId,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function findRideRouteOwnership(routeId: string) {
  const result = await pool.query<{
    id: string;
    created_by: string;
  }>(
    'SELECT id, created_by FROM routes WHERE id = $1',
    [routeId],
  );
  return result.rows[0] ?? null;
}

export async function insertRide(
  driverId: string,
  input: CreateRideInput,
): Promise<RideRecord> {
  const result = await pool.query<RideRecord>(
    `INSERT INTO rides
      (driver_id, vehicle_id, route_id, departure_time, available_seats, total_seats, price_per_seat)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      driverId,
      input.vehicle_id,
      input.route_id,
      input.departure_time,
      input.available_seats,
      input.total_seats,
      input.price_per_seat,
    ],
  );

  return result.rows[0]!;
}

export async function findRides(query: ListRidesQuery) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.route_id) {
    params.push(query.route_id);
    conditions.push(`r.route_id = $${params.length}`);
  }
  if (query.date) {
    params.push(query.date);
    conditions.push(`DATE(r.departure_time) = $${params.length}`);
  }
  if (query.available_seats !== undefined) {
    params.push(query.available_seats);
    conditions.push(`r.available_seats >= $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT
       r.*,
       u.full_name AS driver_name,
       v.vehicle_type,
       v.brand AS vehicle_brand,
       v.model AS vehicle_model,
       v.registration_number AS vehicle_registration_number,
       rt.distance_km,
       rt.estimated_minutes,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM rides r
     JOIN users u ON u.id = r.driver_id
     JOIN vehicles v ON v.id = r.vehicle_id
     JOIN routes rt ON rt.id = r.route_id
     LEFT JOIN locations sl ON sl.id = rt.start_location_id
     LEFT JOIN locations el ON el.id = rt.end_location_id
     ${whereClause}
     ORDER BY r.departure_time ASC`,
    params,
  );

  return result.rows;
}

export async function findRidesByDriverId(driverId: string) {
  const result = await pool.query(
    `SELECT
       r.*,
       v.vehicle_type,
       v.brand AS vehicle_brand,
       v.model AS vehicle_model,
       v.registration_number AS vehicle_registration_number,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM rides r
     JOIN vehicles v ON v.id = r.vehicle_id
     JOIN routes rt ON rt.id = r.route_id
     LEFT JOIN locations sl ON sl.id = rt.start_location_id
     LEFT JOIN locations el ON el.id = rt.end_location_id
     WHERE r.driver_id = $1
     ORDER BY r.departure_time DESC`,
    [driverId],
  );

  return result.rows;
}

export async function findRideDetailsById(id: string) {
  const result = await pool.query(
    `SELECT
       r.*,
       u.full_name AS driver_name,
       v.vehicle_type,
       v.brand AS vehicle_brand,
       v.model AS vehicle_model,
       v.registration_number AS vehicle_registration_number,
       rt.distance_km,
       rt.estimated_minutes,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM rides r
     JOIN users u ON u.id = r.driver_id
     JOIN vehicles v ON v.id = r.vehicle_id
     JOIN routes rt ON rt.id = r.route_id
     LEFT JOIN locations sl ON sl.id = rt.start_location_id
     LEFT JOIN locations el ON el.id = rt.end_location_id
     WHERE r.id = $1`,
    [id],
  );

  return result.rows[0] ?? null;
}

export async function findRideOwnershipAndSeats(id: string) {
  const result = await pool.query<{
    id: string;
    driver_id: string;
    available_seats: number;
    total_seats: number;
  }>(
    'SELECT id, driver_id, available_seats, total_seats FROM rides WHERE id = $1',
    [id],
  );
  return result.rows[0] ?? null;
}

export async function updateRideById(id: string, input: UpdateRideInput) {
  const result = await pool.query<RideRecord>(
    `UPDATE rides
     SET
       departure_time = COALESCE($1, departure_time),
       available_seats = COALESCE($2, available_seats),
       total_seats = COALESCE($3, total_seats),
       price_per_seat = COALESCE($4, price_per_seat),
       status = COALESCE($5, status)
     WHERE id = $6
     RETURNING *`,
    [
      input.departure_time ?? null,
      input.available_seats ?? null,
      input.total_seats ?? null,
      input.price_per_seat ?? null,
      input.status ?? null,
      id,
    ],
  );

  return result.rows[0]!;
}

export async function rideHasBookings(rideId: string): Promise<boolean> {
  const result = await pool.query(
    'SELECT 1 FROM bookings WHERE ride_id = $1 LIMIT 1',
    [rideId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteRideById(id: string): Promise<void> {
  await pool.query('DELETE FROM rides WHERE id = $1', [id]);
}
