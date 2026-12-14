import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  addRouteStop,
  createRoute,
  createReverseRoute,
  deleteRoute,
  deleteRouteStop,
  getRouteById,
  getRoutes,
  getRouteStops,
  updateRoute,
} from './routes.controller.js';

export const routeRouter = Router();

routeRouter.post('/', requireAuth, allowRoles('admin'), createRoute);
routeRouter.post('/:id/reverse', requireAuth, allowRoles('admin'), createReverseRoute);
routeRouter.get('/', getRoutes);
routeRouter.get('/:id', getRouteById);
routeRouter.put('/:id', requireAuth, allowRoles('admin'), updateRoute);
routeRouter.delete('/:id', requireAuth, allowRoles('admin'), deleteRoute);

routeRouter.post(
  '/:id/stops',
  requireAuth,
  allowRoles('admin'),
  addRouteStop,
);
routeRouter.get('/:id/stops', getRouteStops);
routeRouter.delete('/:id/stops/:stopId', requireAuth, allowRoles('admin'), deleteRouteStop);
