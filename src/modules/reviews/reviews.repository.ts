import { pool } from '../../config/db.js';
import type { ReviewRecord } from './reviews.types.js';

export async function findBookingForReview(bookingId: string) {
  const result = await pool.query<{
    id: string;
    ride_id: string;
    passenger_id: string;
    status: string;
    driver_id: string;
  }>(
    `SELECT b.id, b.ride_id, b.passenger_id, b.status, r.driver_id
     FROM bookings b
     JOIN rides r ON r.id = b.ride_id
     WHERE b.id = $1`,
    [bookingId],
  );
  return result.rows[0] ?? null;
}

export async function insertReview(params: {
  bookingId: string;
  rideId: string;
  passengerId: string;
  driverId: string;
  rating: number;
  review: string | null;
}): Promise<ReviewRecord> {
  const result = await pool.query<ReviewRecord>(
    `INSERT INTO reviews (booking_id, ride_id, passenger_id, driver_id, rating, review)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      params.bookingId,
      params.rideId,
      params.passengerId,
      params.driverId,
      params.rating,
      params.review,
    ],
  );
  return result.rows[0]!;
}

export async function findDriverReviewsAndSummary(driverId: string) {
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
      [driverId],
    ),
    pool.query<{
      total_reviews: number;
      average_rating: number;
      star_1: number;
      star_2: number;
      star_3: number;
      star_4: number;
      star_5: number;
    }>(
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
      [driverId],
    ),
  ]);

  return {
    reviews: reviewsResult.rows,
    summary: summaryResult.rows[0]!,
  };
}

export async function findReviewsByPassengerId(passengerId: string) {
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
    [passengerId],
  );
  return result.rows;
}

export async function findReviewDetailsById(id: string) {
  const result = await pool.query(
    `SELECT
       rev.*,
       p.full_name AS passenger_name,
       d.full_name AS driver_name
     FROM reviews rev
     JOIN users p ON p.id = rev.passenger_id
     JOIN users d ON d.id = rev.driver_id
     WHERE rev.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findReviewOwnershipById(id: string) {
  const result = await pool.query<{ id: string; passenger_id: string }>(
    'SELECT id, passenger_id FROM reviews WHERE id = $1',
    [id],
  );
  return result.rows[0] ?? null;
}

export async function deleteReviewById(id: string): Promise<void> {
  await pool.query('DELETE FROM reviews WHERE id = $1', [id]);
}
