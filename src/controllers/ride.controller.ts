import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { notifyRidePassengers } from '../utils/notify.js';

const uuidSchema = z.string().uuid();

const createRideSchema = z.object({
  vehicle_id: z.string().uuid(),
  route_id: z.string().uuid(),
  departure_time: z.string().datetime({ offset: true }).or(z.string().datetime()),
  available_seats: z.number().int().min(0),
  total_seats: z.number().int().positive(),
  price_per_seat: z.number().min(0),
});

const updateRideSchema = z
  .object({
    departure_time: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
    available_seats: z.number().int().min(0).optional(),
    total_seats: z.number().int().positive().optional(),
    price_per_seat: z.number().min(0).optional(),
    status: z.enum(['scheduled', 'in_progress', 'completed', 'cancelled']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

const listRidesQuerySchema = z.object({
  route_id: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  available_seats: z.coerce.number().int().min(1).optional(),
});

export async function createRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createRideSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ride details',
      errors: parsed.error.flatten(),
    });
  }

  const { vehicle_id, route_id, departure_time, available_seats, total_seats, price_per_seat } =
    parsed.data;

  if (available_seats > total_seats) {
    return res.status(400).json({
      status: 'error',
      message: 'available_seats cannot exceed total_seats.',
    });
  }

  const vehicleResult = await pool.query('SELECT id, user_id FROM vehicles WHERE id = $1', [
    vehicle_id,
  ]);
  if (vehicleResult.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Vehicle not found.',
    });
  }

  if (vehicleResult.rows[0].user_id !== req.authUser.id) {
    return res.status(403).json({
      status: 'error',
      message: 'You can only create rides with your own vehicle.',
    });
  }

  const routeResult = await pool.query('SELECT id FROM routes WHERE id = $1', [route_id]);
  if (routeResult.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  const result = await pool.query(
    `INSERT INTO rides
      (driver_id, vehicle_id, route_id, departure_time, available_seats, total_seats, price_per_seat)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [req.authUser.id, vehicle_id, route_id, departure_time, available_seats, total_seats, price_per_seat],
  );

  return res.status(201).json({
    status: 'success',
    message: 'Ride created successfully.',
    ride: result.rows[0],
  });
}

export async function getRides(req: Request, res: Response) {
  const parsedQuery = listRidesQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid query filters',
      errors: parsedQuery.error.flatten(),
    });
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (parsedQuery.data.route_id) {
    params.push(parsedQuery.data.route_id);
    conditions.push(`r.route_id = $${params.length}`);
  }
  if (parsedQuery.data.date) {
    params.push(parsedQuery.data.date);
    conditions.push(`DATE(r.departure_time) = $${params.length}`);
  }
  if (parsedQuery.data.available_seats !== undefined) {
    params.push(parsedQuery.data.available_seats);
    conditions.push(`r.available_seats >= $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT
       r.*,
       u.full_name AS driver_name,
       u.phone AS driver_phone,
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

  return res.status(200).json({
    status: 'success',
    rides: result.rows,
  });
}

export async function getMyRides(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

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
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    rides: result.rows,
  });
}

export async function getRideById(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  const result = await pool.query(
    `SELECT
       r.*,
       u.full_name AS driver_name,
       u.phone AS driver_phone,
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
    [parsedId.data],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Ride not found.' });
  }

  return res.status(200).json({
    status: 'success',
    ride: result.rows[0],
  });
}

export async function updateRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  const parsedBody = updateRideSchema.safeParse(req.body);
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ride update details',
      errors: parsedBody.error.flatten(),
    });
  }

  const existing = await pool.query(
    'SELECT id, driver_id, available_seats, total_seats FROM rides WHERE id = $1',
    [parsedId.data],
  );
  if (existing.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Ride not found.' });
  }

  if (existing.rows[0].driver_id !== req.authUser.id) {
    return res.status(403).json({
      status: 'error',
      message: 'You can only update your own rides.',
    });
  }

  const nextAvailable = parsedBody.data.available_seats ?? existing.rows[0].available_seats;
  const nextTotal = parsedBody.data.total_seats ?? existing.rows[0].total_seats;

  if (nextAvailable > nextTotal) {
    return res.status(400).json({
      status: 'error',
      message: 'available_seats cannot exceed total_seats.',
    });
  }

  const result = await pool.query(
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
      parsedBody.data.departure_time ?? null,
      parsedBody.data.available_seats ?? null,
      parsedBody.data.total_seats ?? null,
      parsedBody.data.price_per_seat ?? null,
      parsedBody.data.status ?? null,
      parsedId.data,
    ],
  );

  const isCancelled = parsedBody.data.status === 'cancelled';
  await notifyRidePassengers({
    rideId: parsedId.data,
    excludeUserId: req.authUser.id,
    title: isCancelled ? 'Ride Cancelled' : 'Ride Updated',
    message: isCancelled
      ? 'A ride you booked has been cancelled by the driver.'
      : 'Details for a ride you booked have been updated.',
    type: isCancelled ? 'ride_cancelled' : 'ride_updated',
  });

  return res.status(200).json({
    status: 'success',
    message: 'Ride updated successfully.',
    ride: result.rows[0],
  });
}

export async function deleteRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  const existing = await pool.query('SELECT id, driver_id FROM rides WHERE id = $1', [
    parsedId.data,
  ]);
  if (existing.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Ride not found.' });
  }

  if (existing.rows[0].driver_id !== req.authUser.id && req.authUser.role !== 'admin') {
    return res.status(403).json({
      status: 'error',
      message: 'You are not authorized to delete this ride.',
    });
  }

  const bookingsExist = await pool.query('SELECT 1 FROM bookings WHERE ride_id = $1 LIMIT 1', [
    parsedId.data,
  ]);
  if ((bookingsExist.rowCount ?? 0) > 0) {
    return res.status(409).json({
      status: 'error',
      message: 'Cannot delete a ride that has existing bookings.',
    });
  }

  await pool.query('DELETE FROM rides WHERE id = $1', [parsedId.data]);

  return res.status(200).json({
    status: 'success',
    message: 'Ride deleted successfully.',
  });
}
