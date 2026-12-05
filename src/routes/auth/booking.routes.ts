import { Router } from 'express';
import {
  cancelBooking,
  createBooking,
  getAllBookings,
  getBookingById,
  getMyBookings,
  updateBookingStatus,
} from '../../controllers/booking.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';

export const bookingRouter = Router();

bookingRouter.post('/', requireAuth, allowRoles('passenger'), createBooking);
bookingRouter.get('/', requireAuth, allowRoles('admin'), getAllBookings);
bookingRouter.get('/my-bookings', requireAuth, allowRoles('passenger'), getMyBookings);
bookingRouter.get('/:id', requireAuth, getBookingById);
bookingRouter.put('/:id/cancel', requireAuth, allowRoles('passenger', 'admin'), cancelBooking);
bookingRouter.put('/:id/status', requireAuth, allowRoles('driver', 'admin'), updateBookingStatus);
