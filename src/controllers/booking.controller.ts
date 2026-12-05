import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { createNotification } from '../utils/notify.js';

const uuidSchema = z.string().uuid();

const createBookingSchema = z.object({
  ride_id: z.string().uuid(),
  seats_booked: z.number().int().positive(),
});

const updateBookingStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
};

const BOOKING_DETAILS_SELECT = `
  SELECT
    b.*,
    p.full_name AS passenger_name,
    p.phone AS passenger_phone,
    r.driver_id,
    r.departure_time,
    r.price_per_seat,
    r.status AS ride_status,
    d.full_name AS driver_name,
    d.phone AS driver_phone,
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
  FROM bookings b
  JOIN users p ON p.id = b.passenger_id
  JOIN rides r ON r.id = b.ride_id
  JOIN users d ON d.id = r.driver_id
  JOIN vehicles v ON v.id = r.vehicle_id
  JOIN routes rt ON rt.id = r.route_id
  LEFT JOIN locations sl ON sl.id = rt.start_location_id
  LEFT JOIN locations el ON el.id = rt.end_location_id
`;

export async function createBooking(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid booking details',
      errors: parsed.error.flatten(),
    });
  }

  const { ride_id, seats_booked } = parsed.data;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const rideResult = await client.query(
      `SELECT id, driver_id, departure_time, available_seats, price_per_seat, status
       FROM rides
       WHERE id = $1
       FOR UPDATE`,
      [ride_id],
    );

    if (rideResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Ride not found.' });
    }

    const ride = rideResult.rows[0];

    if (ride.driver_id === req.authUser.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        status: 'error',
        message: 'Drivers cannot book their own ride.',
      });
    }

    if (ride.status !== 'scheduled') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: 'Only scheduled rides can be booked.',
      });
    }

    if (new Date(ride.departure_time) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: 'Cannot book a ride in the past.',
      });
    }

    if (ride.available_seats < seats_booked) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        status: 'error',
        message: 'Insufficient available seats for this ride.',
      });
    }

    const totalAmount = Number(ride.price_per_seat) * seats_booked;

    const bookingResult = await client.query(
      `INSERT INTO bookings (ride_id, passenger_id, seats_booked, total_amount)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [ride_id, req.authUser.id, seats_booked, totalAmount],
    );

    await client.query(
      'UPDATE rides SET available_seats = available_seats - $1 WHERE id = $2',
      [seats_booked, ride_id],
    );

    await client.query('COMMIT');

    await createNotification({
      userId: ride.driver_id,
      title: 'New Booking Received',
      message: `A passenger booked ${seats_booked} seat(s) on your ride.`,
      type: 'booking_created',
      relatedId: bookingResult.rows[0].id,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Booking created successfully.',
      booking: bookingResult.rows[0],
    });
  } catch (error: unknown) {
    await client.query('ROLLBACK');
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'You have already booked this ride.',
      });
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function getAllBookings(_req: Request, res: Response) {
  const result = await pool.query(`${BOOKING_DETAILS_SELECT} ORDER BY b.created_at DESC`);
  return res.status(200).json({
    status: 'success',
    bookings: result.rows,
  });
}

export async function getMyBookings(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const result = await pool.query(
    `${BOOKING_DETAILS_SELECT} WHERE b.passenger_id = $1 ORDER BY b.created_at DESC`,
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    bookings: result.rows,
  });
}

export async function getBookingById(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid booking ID.' });
  }

  const result = await pool.query(`${BOOKING_DETAILS_SELECT} WHERE b.id = $1`, [parsedId.data]);

  if (result.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Booking not found.' });
  }

  const booking = result.rows[0];
  const isAuthorized =
    req.authUser.role === 'admin' ||
    booking.passenger_id === req.authUser.id ||
    booking.driver_id === req.authUser.id;

  if (!isAuthorized) {
    return res.status(403).json({
      status: 'error',
      message: 'You are not authorized to view this booking.',
    });
  }

  return res.status(200).json({
    status: 'success',
    booking,
  });
}

export async function cancelBooking(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid booking ID.' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT b.id, b.ride_id, b.passenger_id, b.seats_booked, b.status, r.driver_id
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [parsedId.data],
    );

    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Booking not found.' });
    }

    const booking = existing.rows[0];

    if (req.authUser.role !== 'admin' && booking.passenger_id !== req.authUser.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        status: 'error',
        message: 'You are not authorized to cancel this booking.',
      });
    }

    if (booking.status === 'cancelled' || booking.status === 'completed') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: `Cannot cancel a booking that is already ${booking.status}.`,
      });
    }

    const updated = await client.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [parsedId.data],
    );

    await client.query(
      'UPDATE rides SET available_seats = available_seats + $1 WHERE id = $2',
      [booking.seats_booked, booking.ride_id],
    );

    await client.query('COMMIT');

    const notifyTarget =
      req.authUser.id === booking.passenger_id ? booking.driver_id : booking.passenger_id;
    if (notifyTarget && notifyTarget !== req.authUser.id) {
      await createNotification({
        userId: notifyTarget,
        title: 'Booking Cancelled',
        message: `A booking for ${booking.seats_booked} seat(s) has been cancelled.`,
        type: 'booking_cancelled',
        relatedId: booking.id,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Booking cancelled and seats restored successfully.',
      booking: updated.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateBookingStatus(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid booking ID.' });
  }

  const parsedBody = updateBookingStatusSchema.safeParse(req.body);
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid booking status',
      errors: parsedBody.error.flatten(),
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT b.id, b.ride_id, b.passenger_id, b.seats_booked, b.status, r.driver_id
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [parsedId.data],
    );

    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Booking not found.' });
    }

    const booking = existing.rows[0];

    if (req.authUser.role !== 'admin' && booking.driver_id !== req.authUser.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        status: 'error',
        message: 'Only the ride owner or an admin can update booking status.',
      });
    }

    const nextStatus = parsedBody.data.status;
    const allowedNext = ALLOWED_TRANSITIONS[booking.status] ?? [];

    if (!allowedNext.includes(nextStatus)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: `Cannot transition booking status from '${booking.status}' to '${nextStatus}'.`,
      });
    }

    const updated = await client.query(
      'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
      [nextStatus, parsedId.data],
    );

    if (nextStatus === 'cancelled') {
      await client.query(
        'UPDATE rides SET available_seats = available_seats + $1 WHERE id = $2',
        [booking.seats_booked, booking.ride_id],
      );
    }

    await client.query('COMMIT');

    if (booking.passenger_id !== req.authUser.id) {
      if (nextStatus === 'confirmed') {
        await createNotification({
          userId: booking.passenger_id,
          title: 'Booking Confirmed',
          message: 'Your ride booking has been confirmed by the driver.',
          type: 'booking_confirmed',
          relatedId: booking.id,
        });
      } else if (nextStatus === 'cancelled') {
        await createNotification({
          userId: booking.passenger_id,
          title: 'Booking Cancelled',
          message: 'Your ride booking has been cancelled.',
          type: 'booking_cancelled',
          relatedId: booking.id,
        });
      }
    }

    return res.status(200).json({
      status: 'success',
      message: 'Booking status updated successfully.',
      booking: updated.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
