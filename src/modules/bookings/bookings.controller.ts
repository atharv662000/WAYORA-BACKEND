import type { Request, Response } from 'express';
import {
  BookingServiceError,
  cancelBookingService,
  createBookingService,
  getAllBookingsService,
  getBookingByIdService,
  getDriverBookingsService,
  getMyBookingsService,
  updateBookingStatusService,
} from './bookings.service.js';
import {
  createBookingSchema,
  updateBookingStatusSchema,
  uuidSchema,
} from './bookings.validation.js';

export async function createBooking(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid booking details',
      errors: parsed.error.flatten(),
    });
  }

  try {
    const booking = await createBookingService(req.authUser.id, parsed.data);

    return res.status(201).json({
      status: 'success',
      message: 'Booking created successfully.',
      booking,
    });
  } catch (error: unknown) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'You have already booked this ride.',
      });
    }
    throw error;
  }
}

export async function getAllBookings(_req: Request, res: Response) {
  const bookings = await getAllBookingsService();
  return res.status(200).json({
    status: 'success',
    bookings,
  });
}

export async function getMyBookings(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const bookings = await getMyBookingsService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    bookings,
  });
}

export async function getDriverBookings(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const bookings = await getDriverBookingsService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    bookings,
  });
}

export async function getBookingById(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid booking ID.' });
  }

  try {
    const booking = await getBookingByIdService(
      parsedId.data,
      req.authUser.id,
      req.authUser.role,
    );

    return res.status(200).json({
      status: 'success',
      booking,
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function cancelBooking(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid booking ID.' });
  }

  try {
    const booking = await cancelBookingService(
      parsedId.data,
      req.authUser.id,
      req.authUser.role,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Booking cancelled and seats restored successfully.',
      booking,
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function updateBookingStatus(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid booking ID.' });
  }

  const parsedBody = updateBookingStatusSchema.safeParse(req.body);
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid booking status',
      errors: parsedBody.error.flatten(),
    });
  }

  try {
    const booking = await updateBookingStatusService(
      parsedId.data,
      parsedBody.data.status,
      req.authUser.id,
      req.authUser.role,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Booking status updated successfully.',
      booking,
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}
