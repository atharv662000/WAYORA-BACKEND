import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';

const uuidSchema = z.string().uuid();

const createReviewSchema = z.object({
  booking_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().max(2000).optional(),
});

export async function createReview(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid review details',
      errors: parsed.error.flatten(),
    });
  }

  const { booking_id, rating, review } = parsed.data;

  const bookingResult = await pool.query(
    `SELECT b.id, b.ride_id, b.passenger_id, b.status, r.driver_id
     FROM bookings b
     JOIN rides r ON r.id = b.ride_id
     WHERE b.id = $1`,
    [booking_id],
  );

  if (bookingResult.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Booking not found.' });
  }

  const booking = bookingResult.rows[0];

  if (booking.passenger_id !== req.authUser.id) {
    return res.status(403).json({
      status: 'error',
      message: 'You can only review your own bookings.',
    });
  }

  if (booking.status !== 'completed') {
    return res.status(400).json({
      status: 'error',
      message: 'Only completed bookings can be reviewed.',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO reviews (booking_id, ride_id, passenger_id, driver_id, rating, review)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [booking_id, booking.ride_id, req.authUser.id, booking.driver_id, rating, review ?? null],
    );

    return res.status(201).json({
      status: 'success',
      message: 'Review submitted successfully.',
      review: result.rows[0],
    });
  } catch (error: unknown) {
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'A review already exists for this booking.',
      });
    }
    throw error;
  }
}

export async function getDriverReviews(req: Request, res: Response) {
  const parsedDriverId = uuidSchema.safeParse(req.params.driverId);
  if (!parsedDriverId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid driver ID.' });
  }

  const [reviewsResult, summaryResult] = await Promise.all([
    pool.query(
      `SELECT
         rev.id,
         rev.booking_id,
         rev.ride_id,
         rev.rating,
         rev.review,
         rev.created_at,
         p.full_name AS passenger_name
       FROM reviews rev
       JOIN users p ON p.id = rev.passenger_id
       WHERE rev.driver_id = $1
       ORDER BY rev.created_at DESC`,
      [parsedDriverId.data],
    ),
    pool.query(
      `SELECT
         COUNT(*)::int AS total_reviews,
         COALESCE(ROUND(AVG(rating), 2), 0)::float AS average_rating,
         COUNT(*) FILTER (WHERE rating = 1)::int AS star_1,
         COUNT(*) FILTER (WHERE rating = 2)::int AS star_2,
         COUNT(*) FILTER (WHERE rating = 3)::int AS star_3,
         COUNT(*) FILTER (WHERE rating = 4)::int AS star_4,
         COUNT(*) FILTER (WHERE rating = 5)::int AS star_5
       FROM reviews
       WHERE driver_id = $1`,
      [parsedDriverId.data],
    ),
  ]);

  const summary = summaryResult.rows[0];

  return res.status(200).json({
    status: 'success',
    summary: {
      driver_id: parsedDriverId.data,
      total_reviews: summary.total_reviews,
      average_rating: summary.average_rating,
      rating_distribution: {
        1: summary.star_1,
        2: summary.star_2,
        3: summary.star_3,
        4: summary.star_4,
        5: summary.star_5,
      },
    },
    reviews: reviewsResult.rows,
  });
}

export async function getMyReviews(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const result = await pool.query(
    `SELECT
       rev.*,
       d.full_name AS driver_name,
       r.departure_time
     FROM reviews rev
     JOIN users d ON d.id = rev.driver_id
     JOIN rides r ON r.id = rev.ride_id
     WHERE rev.passenger_id = $1
     ORDER BY rev.created_at DESC`,
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    reviews: result.rows,
  });
}

export async function getReviewById(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
  }

  const result = await pool.query(
    `SELECT
       rev.*,
       p.full_name AS passenger_name,
       d.full_name AS driver_name
     FROM reviews rev
     JOIN users p ON p.id = rev.passenger_id
     JOIN users d ON d.id = rev.driver_id
     WHERE rev.id = $1`,
    [parsedId.data],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Review not found.' });
  }

  return res.status(200).json({
    status: 'success',
    review: result.rows[0],
  });
}

export async function deleteReview(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid review ID.' });
  }

  const existing = await pool.query('SELECT id, passenger_id FROM reviews WHERE id = $1', [
    parsedId.data,
  ]);
  if (existing.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Review not found.' });
  }

  if (req.authUser.role !== 'admin' && existing.rows[0].passenger_id !== req.authUser.id) {
    return res.status(403).json({
      status: 'error',
      message: 'You are not authorized to delete this review.',
    });
  }

  await pool.query('DELETE FROM reviews WHERE id = $1', [parsedId.data]);

  return res.status(200).json({
    status: 'success',
    message: 'Review deleted successfully.',
  });
}
