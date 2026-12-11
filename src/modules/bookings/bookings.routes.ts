import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  cancelBooking,
  createBooking,
  getAllBookings,
  getBookingById,
  getDriverBookings,
  getMyBookings,
  updateBookingStatus,
} from './bookings.controller.js';

export const bookingRouter = Router();

bookingRouter.post('/', requireAuth, allowRoles('passenger'), createBooking);
bookingRouter.get('/', requireAuth, allowRoles('admin'), getAllBookings);
bookingRouter.get(
  '/my-bookings',
  requireAuth,
  allowRoles('passenger'),
  getMyBookings,
);
bookingRouter.get(
  '/driver-bookings',
  requireAuth,
  allowRoles('driver'),
  getDriverBookings,
);
bookingRouter.get('/:id', requireAuth, getBookingById);
bookingRouter.put(
  '/:id/cancel',
  requireAuth,
  allowRoles('passenger', 'admin'),
  cancelBooking,
);
bookingRouter.put(
  '/:id/status',
  requireAuth,
  allowRoles('driver', 'admin'),
  updateBookingStatus,
);
