
import type { Request, Response } from 'express';
import {
  addRouteStopService,
  createReverseRouteService,
  createRouteService,
  deleteRouteService,
  deleteRouteStopService,
  getRouteByIdService,
  getRoutesService,
  getRouteStopsService,
  RouteServiceError,
  updateRouteService,
} from './routes.service.js';

import {
  routeSchema,
  routeStopSchema,
  updateRouteSchema,
  uuidSchema,
} from './routes.validation.js';

export async function createRoute(req: Request, res: Response) {
  const parsed = routeSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route details',
      errors: parsed.error.flatten(),
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    const created = await createRouteService(parsed.data, actor);
    const message = created.duplicate_reverse
      ? 'Route created. The reverse route already exists, so it was not duplicated.'
      : created.reverse_route
        ? 'Forward and reverse routes created successfully.'
        : 'Route created successfully.';

    return res.status(201).json({
      status: 'success',
      message,
      route: created.route,
      reverse_route: created.reverse_route,
      duplicate_reverse: created.duplicate_reverse,
    });
  } catch (error: unknown) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    const customStatus = (error as { statusCode?: number }).statusCode;
    if (customStatus) {
      return res.status(customStatus).json({
        status: 'error',
        message: error instanceof Error ? error.message : 'Route operation failed.',
      });
    }
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23503') {
      return res.status(400).json({
        status: 'error',
        message: 'Referenced start_location_id or end_location_id does not exist.',
      });
    }
    throw error;
  }
}

export async function createReverseRoute(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    const result = await createReverseRouteService(parsedId.data, actor);
    return res.status(201).json({
      status: 'success',
      message: 'Reverse route created successfully.',
      route: result.route,
    });
  } catch (error) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function getRoutes(req: Request, res: Response) {
  const actor = req.authUser
    ? { id: req.authUser.id, role: req.authUser.role }
    : { id: '', role: 'passenger' as const };

  const routes = await getRoutesService(actor);

  return res.status(200).json({
    status: 'success',
    routes,
  });
}

export async function getRouteById(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const actor = req.authUser
    ? { id: req.authUser.id, role: req.authUser.role }
    : { id: '', role: 'passenger' as const };

  try {
    const route = await getRouteByIdService(parsedId.data, actor);

    return res.status(200).json({
      status: 'success',
      route,
    });
  } catch (error) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function updateRoute(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const parsedBody = updateRouteSchema.safeParse(req.body);

  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route update details',
      errors: parsedBody.error.flatten(),
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    const route = await updateRouteService(
      parsedId.data,
      parsedBody.data,
      actor,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Route updated successfully.',
      route,
    });
  } catch (error: unknown) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23503') {
      return res.status(400).json({
        status: 'error',
        message: 'Referenced start_location_id or end_location_id does not exist.',
      });
    }
    throw error;
  }
}

export async function deleteRoute(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    await deleteRouteService(parsedId.data, actor);

    return res.status(200).json({
      status: 'success',
      message: 'Route deleted successfully.',
    });
  } catch (error: unknown) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23503') {
      return res.status(409).json({
        status: 'error',
        message: 'Cannot delete a route that is referenced by existing rides.',
      });
    }
    throw error;
  }
}

export async function addRouteStop(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const parsedBody = routeStopSchema.safeParse(req.body);

  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route stop details',
      errors: parsedBody.error.flatten(),
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    const stop = await addRouteStopService(
      parsedId.data,
      parsedBody.data,
      actor,
    );

    return res.status(201).json({
      status: 'success',
      message: 'Route stop added successfully.',
      stop,
    });
  } catch (error: unknown) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    const pgCode = (error as { code?: string }).code;

    if (pgCode === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'A stop with this stop_order already exists for this route.',
      });
    }

    if (pgCode === '23503') {
      return res.status(400).json({
        status: 'error',
        message: 'Referenced location_id does not exist.',
      });
    }

    throw error;
  }
}

export async function getRouteStops(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);

  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const actor = req.authUser
    ? { id: req.authUser.id, role: req.authUser.role }
    : { id: '', role: 'passenger' as const };

  try {
    const stops = await getRouteStopsService(parsedId.data, actor);

    return res.status(200).json({
      status: 'success',
      stops,
    });
  } catch (error) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function deleteRouteStop(req: Request, res: Response) {
  const parsedRouteId = uuidSchema.safeParse(req.params.id);
  const parsedStopId = uuidSchema.safeParse(req.params.stopId);

  if (!parsedRouteId.success || !parsedStopId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID or stop ID.',
    });
  }

  const actor = {
    id: req.authUser!.id,
    role: req.authUser!.role,
  };

  try {
    await deleteRouteStopService(
      parsedRouteId.data,
      parsedStopId.data,
      actor,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Route stop deleted successfully.',
    });
  } catch (error) {
    if (error instanceof RouteServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}
