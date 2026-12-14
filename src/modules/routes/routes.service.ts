
import {
  deleteRouteById,
  deleteRouteStopById,
  findAllRoutes,
  findRouteById,
  findRouteLocations,
  findRouteStopsByRouteId,
  createRoutePairTransaction,
  createReverseRouteTransaction,
  insertRouteStop,
  updateRouteWithStops,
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

export function reverseIntermediateStopIds(stopIds: string[]): string[] {
  return [...stopIds].reverse();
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
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can create routes.');
  }
  if (input.start_location_id === input.end_location_id) {
    throw new RouteServiceError(
      400,
      'Start and end locations cannot be the same.',
    );
  }

  const result = await createRoutePairTransaction(input, actor.id);
  return {
    route: result.forward,
    reverse_route: result.reverse,
    duplicate_reverse: result.duplicateReverse,
  };
}

export async function createReverseRouteService(
  routeId: string,
  actor: RouteActor,
) {
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can create reverse routes.');
  }
  try {
    return await createReverseRouteTransaction(routeId, actor.id);
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode) {
      throw new RouteServiceError(
        statusCode,
        error instanceof Error ? error.message : 'Reverse route operation failed.',
      );
    }
    throw error;
  }
}

export async function getRoutesService(actor: RouteActor) {
  return findAllRoutes(actor);
}

export async function getRouteByIdService(
  id: string,
  actor: RouteActor,
) {
  const route = await findRouteById(id);

  if (!route) {
    throw new RouteServiceError(404, 'Route not found.');
  }

  const stops = await findRouteStopsByRouteId(id);

  return {
    ...route,
    stops: stops.map((stop) => ({
      ...stop,
      pickup: stop.location_id !== route.end_location_id,
      dropoff: stop.location_id !== route.start_location_id,
    })),
  };
}

export async function updateRouteService(
  id: string,
  input: UpdateRouteInput,
  actor: RouteActor,
) {
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can edit routes.');
  }
  const existing = await verifyRouteOwnership(id, actor);

  const nextStart = input.start_location_id ?? existing.start_location_id;
  const nextEnd = input.end_location_id ?? existing.end_location_id;

  if (nextStart && nextEnd && nextStart === nextEnd) {
    throw new RouteServiceError(
      400,
      'Start and end locations cannot be the same.',
    );
  }
  const stops = input.intermediate_stop_ids ?? [];
  if (new Set(stops).size !== stops.length) {
    throw new RouteServiceError(400, 'A stop cannot appear twice.');
  }
  if (nextStart && stops.includes(nextStart)) {
    throw new RouteServiceError(400, 'An intermediate stop cannot equal the start location.');
  }
  if (nextEnd && stops.includes(nextEnd)) {
    throw new RouteServiceError(400, 'An intermediate stop cannot equal the destination.');
  }

  const updated = await updateRouteWithStops(id, input, actor);

  if (!updated) {
    throw new RouteServiceError(404, 'Route not found.');
  }

  return updated;
}

export async function deleteRouteService(
  id: string,
  actor: RouteActor,
) {
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can delete routes.');
  }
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
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can edit route stops.');
  }
  await verifyRouteOwnership(routeId, actor);

  return insertRouteStop(routeId, input);
}

export async function getRouteStopsService(
  routeId: string,
  actor: RouteActor,
) {
  const route = await findRouteById(routeId);
  if (!route) {
    throw new RouteServiceError(404, 'Route not found.');
  }
  const stops = await findRouteStopsByRouteId(routeId);
  return stops.map((stop) => ({
    ...stop,
    pickup: stop.location_id !== route.end_location_id,
    dropoff: stop.location_id !== route.start_location_id,
  }));
}

export async function deleteRouteStopService(
  routeId: string,
  stopId: string,
  actor: RouteActor,
) {
  if (actor.role !== 'admin') {
    throw new RouteServiceError(403, 'Only administrators can edit route stops.');
  }
  await verifyRouteOwnership(routeId, actor);

  const deleted = await deleteRouteStopById(stopId, routeId);

  if (!deleted) {
    throw new RouteServiceError(404, 'Route stop not found.');
  }
}
