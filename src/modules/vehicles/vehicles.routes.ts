import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  createVehicle,
  deleteVehicle,
  getMyVehicles,
  updateVehicle,
} from './vehicles.controller.js';

export const vehicleRouter = Router();

vehicleRouter.post(
  '/',
  requireAuth,
  allowRoles('driver', 'admin'),
  createVehicle,
);

vehicleRouter.get(
  '/',
  requireAuth,
  allowRoles('driver', 'admin'),
  getMyVehicles,
);

vehicleRouter.put(
  '/:id',
  requireAuth,
  allowRoles('driver', 'admin'),
  updateVehicle,
);

vehicleRouter.delete(
  '/:id',
  requireAuth,
  allowRoles('driver', 'admin'),
  deleteVehicle,
);
