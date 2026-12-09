import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import { createLocation, getLocations } from './locations.controller.js';

export const locationRouter = Router();

locationRouter.post(
  '/',
  requireAuth,
  allowRoles('admin', 'driver'),
  createLocation,
);

locationRouter.get('/', requireAuth, getLocations);
