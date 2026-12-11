import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  addRouteStop,
  createRoute,
  deleteRoute,
  deleteRouteStop,
  getRouteById,
  getRoutes,
  getRouteStops,
  updateRoute,
} from './routes.controller.js';

export const routeRouter = Router();

routeRouter.post('/', requireAuth, allowRoles('admin', 'driver'), createRoute);
routeRouter.get('/', getRoutes);
routeRouter.get('/:id', getRouteById);
routeRouter.put('/:id', requireAuth, allowRoles('admin', 'driver'), updateRoute);
routeRouter.delete(
  '/:id',
  requireAuth,
  allowRoles('admin', 'driver'),
  deleteRoute,
);

routeRouter.post(
  '/:id/stops',
  requireAuth,
  allowRoles('admin', 'driver'),
  addRouteStop,
);
routeRouter.get('/:id/stops', getRouteStops);
routeRouter.delete(
  '/:id/stops/:stopId',
  requireAuth,
  allowRoles('admin', 'driver'),
  deleteRouteStop,
);
