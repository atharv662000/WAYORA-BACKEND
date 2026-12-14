import {
  deleteReviewById,
  findBookingForReview,
  findDriverReviewsAndSummary,
  findReviewDetailsById,
  findReviewOwnershipById,
  findReviewsByPassengerId,
  insertReview,
} from './reviews.repository.js';
import type { CreateReviewInput } from './reviews.types.js';

export class ReviewServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export async function createReviewService(
  passengerId: string,
  input: CreateReviewInput,
) {
  const booking = await findBookingForReview(input.booking_id);
  if (!booking) {
    throw new ReviewServiceError(404, 'Booking not found.');
  }

  if (booking.passenger_id !== passengerId) {
    throw new ReviewServiceError(403, 'You can only review your own bookings.');
  }

  if (booking.status !== 'completed') {
    throw new ReviewServiceError(
      400,
      'Only completed bookings can be reviewed.',
    );
  }

  return insertReview({
    bookingId: input.booking_id,
    rideId: booking.ride_id,
    passengerId,
    driverId: booking.driver_id,
    rating: input.rating,
    review: input.review ?? null,
  });
}

export async function getDriverReviewsService(driverId: string) {
  const { reviews, summary } = await findDriverReviewsAndSummary(driverId);

  return {
    summary: {
      driver_id: driverId,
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
    reviews,
  };
}

export async function getMyReviewsService(passengerId: string) {
  return findReviewsByPassengerId(passengerId);
}

export function canUserViewReview(
  review: { passenger_id: string; driver_id: string },
  userId: string,
  userRole: string,
): boolean {
  return (
    userRole === 'admin' ||
    review.passenger_id === userId ||
    review.driver_id === userId
  );
}

export async function getReviewByIdService(
  id: string,
  userId: string,
  userRole: string,
) {
  const review = await findReviewDetailsById(id);
  if (!review) {
    throw new ReviewServiceError(404, 'Review not found.');
  }
  if (!canUserViewReview(review, userId, userRole)) {
    throw new ReviewServiceError(
      403,
      'You are not authorized to view this review.',
    );
  }
  return review;
}

export async function deleteReviewService(
  id: string,
  userId: string,
  userRole: string,
) {
  const existing = await findReviewOwnershipById(id);
  if (!existing) {
    throw new ReviewServiceError(404, 'Review not found.');
  }

  if (userRole !== 'admin' && existing.passenger_id !== userId) {
    throw new ReviewServiceError(
      403,
      'You are not authorized to delete this review.',
    );
  }

  await deleteReviewById(id);
}
