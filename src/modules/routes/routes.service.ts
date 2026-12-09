
import {
  deleteRouteById,
  deleteRouteStopById,
  findAllRoutes,
  findRouteById,
  findRouteLocations,
  findRouteStopsByRouteId,
  insertRoute,
  insertRouteStop,
  updateRouteById,
} from './routes.repository.js';

import type {
  CreateRouteInput,
  CreateRouteStopInput,
  RouteActor,
  UpdateRouteInput,
} from './routes.types.js';

export class RouteServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

async function verifyRouteOwnership(
  routeId: string,
  actor: RouteActor,
) {
  const route = await findRouteLocations(routeId);

  if (!route) {
    throw new RouteServiceError(404, 'Route not found.');
  }

  if (actor.role === 'driver' && route.created_by !== actor.id) {
    throw new RouteServiceError(
      403,
      'You are not allowed to access this route.',
    );
  }

  return route;
}

export async function createRouteService(
  input: CreateRouteInput,
  actor: RouteActor,
) {
  if (input.start_location_id === input.end_location_id) {
    throw new RouteServiceError(
      400,
      'Start and end locations cannot be the same.',
    );
  }

  return insertRoute(input, actor.id);
}

export async function getRoutesService(actor: RouteActor) {
  return findAllRoutes(actor);
}

export async function getRouteByIdService(
  id: string,
  actor: RouteActor,
) {
  await verifyRouteOwnership(id, actor);

  const route = await findRouteById(id);

  if (!route) {
    throw new RouteServiceError(404, 'Route not found.');
  }

  const stops = await findRouteStopsByRouteId(id);

  return {
    ...route,
    stops,
  };
}

export async function updateRouteService(
  id: string,
  input: UpdateRouteInput,
  actor: RouteActor,
) {
  const existing = await verifyRouteOwnership(id, actor);

  const nextStart = input.start_location_id ?? existing.start_location_id;
  const nextEnd = input.end_location_id ?? existing.end_location_id;

  if (nextStart && nextEnd && nextStart === nextEnd) {
    throw new RouteServiceError(
      400,
      'Start and end locations cannot be the same.',
    );
  }

  const updated = await updateRouteById(id, input, actor);

  if (!updated) {
    throw new RouteServiceError(404, 'Route not found.');
  }

  return updated;
}

export async function deleteRouteService(
  id: string,
  actor: RouteActor,
) {
  await verifyRouteOwnership(id, actor);

  const deleted = await deleteRouteById(id, actor);

  if (!deleted) {
    throw new RouteServiceError(404, 'Route not found.');
  }
}

export async function addRouteStopService(
  routeId: string,
  input: CreateRouteStopInput,
  actor: RouteActor,
) {
  await verifyRouteOwnership(routeId, actor);

  return insertRouteStop(routeId, input);
}

export async function getRouteStopsService(
  routeId: string,
  actor: RouteActor,
) {
  await verifyRouteOwnership(routeId, actor);

  return findRouteStopsByRouteId(routeId);
}

export async function deleteRouteStopService(
  routeId: string,
  stopId: string,
  actor: RouteActor,
) {
  await verifyRouteOwnership(routeId, actor);

  const deleted = await deleteRouteStopById(stopId, routeId);

  if (!deleted) {
    throw new RouteServiceError(404, 'Route stop not found.');
  }
}
