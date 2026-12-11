import { pool } from '../../config/db.js';
import type { BookingRecord, BookingStatus } from './bookings.types.js';
import { isValidBookingSegment } from './booking-segment.js';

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

export async function findAllBookingsDetails() {
  const result = await pool.query(
    `${BOOKING_DETAILS_SELECT} ORDER BY b.created_at DESC`,
  );
  return result.rows;
}

export async function findBookingsByPassengerId(passengerId: string) {
  const result = await pool.query(
    `${BOOKING_DETAILS_SELECT} WHERE b.passenger_id = $1 ORDER BY b.created_at DESC`,
    [passengerId],
  );
  return result.rows;
}

export async function findBookingsByDriverId(driverId: string) {
  const result = await pool.query(
    `${BOOKING_DETAILS_SELECT} WHERE r.driver_id = $1 ORDER BY b.created_at DESC`,
    [driverId],
  );
  return result.rows;
}

export async function findBookingDetailsById(id: string) {
  const result = await pool.query(
    `${BOOKING_DETAILS_SELECT} WHERE b.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createBookingTransaction(params: {
  rideId: string;
  passengerId: string;
  seatsBooked: number;
  pickupId?: string;
  dropId?: string;
}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const rideResult = await client.query<{
      id: string;
      driver_id: string;
      departure_time: Date | string;
      route_id: string;
      start_location_id: string | null;
      end_location_id: string | null;
      available_seats: number;
      price_per_seat: number;
      status: string;
    }>(
      `SELECT r.id, r.driver_id, r.route_id, r.departure_time,
              r.available_seats, r.price_per_seat, r.status,
              rt.start_location_id, rt.end_location_id
       FROM rides r
       JOIN routes rt ON rt.id = r.route_id
       WHERE r.id = $1
       FOR UPDATE OF r`,
      [params.rideId],
    );

    if (rideResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return { errorStatus: 404, errorMessage: 'Ride not found.' } as const;
    }

    const ride = rideResult.rows[0]!;

    if (ride.driver_id === params.passengerId) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 403,
        errorMessage: 'Drivers cannot book their own ride.',
      } as const;
    }

    if (ride.status !== 'scheduled') {
      await client.query('ROLLBACK');
      return {
        errorStatus: 400,
        errorMessage: 'Only scheduled rides can be booked.',
      } as const;
    }

    if (new Date(ride.departure_time) <= new Date()) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 400,
        errorMessage: 'Cannot book a ride in the past.',
      } as const;
    }

    const pickupId = params.pickupId ?? ride.start_location_id;
    const dropId = params.dropId ?? ride.end_location_id;
    const stopsResult = await client.query<{
      location_id: string;
      stop_order: number;
    }>(
      `SELECT location_id, stop_order
       FROM route_stops
       WHERE route_id = $1
       ORDER BY stop_order ASC`,
      [ride.route_id],
    );

    if (
      !pickupId ||
      !dropId ||
      !isValidBookingSegment({
        startLocationId: ride.start_location_id,
        endLocationId: ride.end_location_id,
        middleStops: stopsResult.rows,
        pickupId,
        dropId,
      })
    ) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 400,
        errorMessage:
          'Pickup and drop-off must be stops on this ride, with pickup before drop-off.',
      } as const;
    }

    if (ride.available_seats < params.seatsBooked) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 409,
        errorMessage: 'Insufficient available seats for this ride.',
      } as const;
    }

    const totalAmount = Number(ride.price_per_seat) * params.seatsBooked;

    const bookingResult = await client.query<BookingRecord>(
      `INSERT INTO bookings
         (ride_id, passenger_id, pickup_id, drop_id, seats_booked, total_amount)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        params.rideId,
        params.passengerId,
        pickupId,
        dropId,
        params.seatsBooked,
        totalAmount,
      ],
    );

    await client.query(
      'UPDATE rides SET available_seats = available_seats - $1 WHERE id = $2',
      [params.seatsBooked, params.rideId],
    );

    await client.query('COMMIT');

    return {
      booking: bookingResult.rows[0]!,
      driverId: ride.driver_id,
    } as const;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function cancelBookingTransaction(params: {
  bookingId: string;
  userId: string;
  userRole: string;
}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existing = await client.query<{
      id: string;
      ride_id: string;
      passenger_id: string;
      seats_booked: number;
      status: BookingStatus;
      driver_id: string;
    }>(
      `SELECT b.id, b.ride_id, b.passenger_id, b.seats_booked, b.status, r.driver_id
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [params.bookingId],
    );

    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return { errorStatus: 404, errorMessage: 'Booking not found.' } as const;
    }

    const booking = existing.rows[0]!;

    if (params.userRole !== 'admin' && booking.passenger_id !== params.userId) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 403,
        errorMessage: 'You are not authorized to cancel this booking.',
      } as const;
    }

    if (booking.status === 'cancelled' || booking.status === 'completed') {
      await client.query('ROLLBACK');
      return {
        errorStatus: 400,
        errorMessage: `Cannot cancel a booking that is already ${booking.status}.`,
      } as const;
    }

    const updated = await client.query<BookingRecord>(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [params.bookingId],
    );

    await client.query(
      'UPDATE rides SET available_seats = available_seats + $1 WHERE id = $2',
      [booking.seats_booked, booking.ride_id],
    );

    await client.query('COMMIT');

    return {
      booking: updated.rows[0]!,
      meta: booking,
    } as const;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
};

export async function updateBookingStatusTransaction(params: {
  bookingId: string;
  nextStatus: BookingStatus;
  userId: string;
  userRole: string;
}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existing = await client.query<{
      id: string;
      ride_id: string;
      passenger_id: string;
      seats_booked: number;
      status: BookingStatus;
      driver_id: string;
    }>(
      `SELECT b.id, b.ride_id, b.passenger_id, b.seats_booked, b.status, r.driver_id
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [params.bookingId],
    );

    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return { errorStatus: 404, errorMessage: 'Booking not found.' } as const;
    }

    const booking = existing.rows[0]!;

    if (params.userRole !== 'admin' && booking.driver_id !== params.userId) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 403,
        errorMessage:
          'Only the ride owner or an admin can update booking status.',
      } as const;
    }

    const allowedNext = ALLOWED_TRANSITIONS[booking.status] ?? [];
    if (!allowedNext.includes(params.nextStatus)) {
      await client.query('ROLLBACK');
      return {
        errorStatus: 400,
        errorMessage: `Cannot transition booking status from '${booking.status}' to '${params.nextStatus}'.`,
      } as const;
    }

    const updated = await client.query<BookingRecord>(
      'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
      [params.nextStatus, params.bookingId],
    );

    if (params.nextStatus === 'cancelled') {
      await client.query(
        'UPDATE rides SET available_seats = available_seats + $1 WHERE id = $2',
        [booking.seats_booked, booking.ride_id],
      );
    }

    await client.query('COMMIT');

    return {
      booking: updated.rows[0]!,
      meta: booking,
    } as const;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
