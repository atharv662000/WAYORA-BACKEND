import { Router } from 'express';
import {
  createLocation,
  getLocations,
} from '../../controllers/location.controller.js';

import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
export const locationRouter = Router();

locationRouter.post(
  '/',
  requireAuth,
  allowRoles('admin', 'driver'),
  createLocation,
);

locationRouter.get(
  '/',
  requireAuth,
  getLocations,
);