import { Router } from 'express';
import {
  createRide,
  deleteRide,
  getMyRides,
  getRideById,
  getRides,
  updateRide,
} from '../../controllers/ride.controller.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';

export const rideRouter = Router();

rideRouter.post('/', requireAuth, allowRoles('driver', 'admin'), createRide);
rideRouter.get('/', requireAuth, getRides);
rideRouter.get('/my-rides', requireAuth, allowRoles('driver', 'admin'), getMyRides);
rideRouter.get('/:id', requireAuth, getRideById);
rideRouter.put('/:id', requireAuth, allowRoles('driver', 'admin'), updateRide);
rideRouter.delete('/:id', requireAuth, allowRoles('driver', 'admin'), deleteRide);
