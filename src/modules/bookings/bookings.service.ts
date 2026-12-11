import { createNotification } from '../../utils/notify.js';
import {
  cancelBookingTransaction,
  createBookingTransaction,
  findAllBookingsDetails,
  findBookingDetailsById,
  findBookingsByDriverId,
  findBookingsByPassengerId,
  updateBookingStatusTransaction,
} from './bookings.repository.js';
import type { BookingStatus, CreateBookingInput } from './bookings.types.js';

export class BookingServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export async function createBookingService(
  passengerId: string,
  input: CreateBookingInput,
) {
  const result = await createBookingTransaction({
    rideId: input.ride_id,
    passengerId,
    seatsBooked: input.seats_booked,
    pickupId: input.pickup_id,
    dropId: input.drop_id,
  });

  if ('errorStatus' in result && result.errorStatus !== undefined) {
    throw new BookingServiceError(result.errorStatus, result.errorMessage);
  }

  await createNotification({
    userId: result.driverId,
    title: 'New Booking Received',
    message: `A passenger booked ${input.seats_booked} seat(s) on your ride.`,
    type: 'booking_created',
    relatedId: result.booking.id,
  });

  return result.booking;
}

export async function getAllBookingsService() {
  return findAllBookingsDetails();
}

export async function getMyBookingsService(passengerId: string) {
  return findBookingsByPassengerId(passengerId);
}

export async function getDriverBookingsService(driverId: string) {
  return findBookingsByDriverId(driverId);
}

export async function getBookingByIdService(
  bookingId: string,
  userId: string,
  userRole: string,
) {
  const booking = await findBookingDetailsById(bookingId);

  if (!booking) {
    throw new BookingServiceError(404, 'Booking not found.');
  }

  const isAuthorized =
    userRole === 'admin' ||
    booking.passenger_id === userId ||
    booking.driver_id === userId;

  if (!isAuthorized) {
    throw new BookingServiceError(
      403,
      'You are not authorized to view this booking.',
    );
  }

  return booking;
}

export async function cancelBookingService(
  bookingId: string,
  userId: string,
  userRole: string,
) {
  const result = await cancelBookingTransaction({
    bookingId,
    userId,
    userRole,
  });

  if ('errorStatus' in result && result.errorStatus !== undefined) {
    throw new BookingServiceError(result.errorStatus, result.errorMessage);
  }

  const notifyTarget =
    userId === result.meta.passenger_id
      ? result.meta.driver_id
      : result.meta.passenger_id;

  if (notifyTarget && notifyTarget !== userId) {
    await createNotification({
      userId: notifyTarget,
      title: 'Booking Cancelled',
      message: `A booking for ${result.meta.seats_booked} seat(s) has been cancelled.`,
      type: 'booking_cancelled',
      relatedId: result.meta.id,
    });
  }

  return result.booking;
}

export async function updateBookingStatusService(
  bookingId: string,
  nextStatus: BookingStatus,
  userId: string,
  userRole: string,
) {
  const result = await updateBookingStatusTransaction({
    bookingId,
    nextStatus,
    userId,
    userRole,
  });

  if ('errorStatus' in result && result.errorStatus !== undefined) {
    throw new BookingServiceError(result.errorStatus, result.errorMessage);
  }

  if (result.meta.passenger_id !== userId) {
    if (nextStatus === 'confirmed') {
      await createNotification({
        userId: result.meta.passenger_id,
        title: 'Booking Confirmed',
        message: 'Your ride booking has been confirmed by the driver.',
        type: 'booking_confirmed',
        relatedId: result.meta.id,
      });
    } else if (nextStatus === 'cancelled') {
      await createNotification({
        userId: result.meta.passenger_id,
        title: 'Booking Cancelled',
        message: 'Your ride booking has been cancelled.',
        type: 'booking_cancelled',
        relatedId: result.meta.id,
      });
    }
  }

  return result.booking;
}
