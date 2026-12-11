import type { Request, Response } from 'express';
import {
  createRideService,
  deleteRideService,
  getMyRidesService,
  getRideByIdService,
  getRidesService,
  RideServiceError,
  updateRideService,
} from './rides.service.js';
import {
  createRideSchema,
  listRidesQuerySchema,
  updateRideSchema,
  uuidSchema,
} from './rides.validation.js';

export async function createRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createRideSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ride details',
      errors: parsed.error.flatten(),
    });
  }

  try {
    const ride = await createRideService(
      req.authUser.id,
      req.authUser.role,
      parsed.data,
    );

    return res.status(201).json({
      status: 'success',
      message: 'Ride created successfully.',
      ride,
    });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function getRides(req: Request, res: Response) {
  const parsedQuery = listRidesQuerySchema.safeParse(req.query);
  if (!parsedQuery.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid query filters',
      errors: parsedQuery.error.flatten(),
    });
  }

  const rides = await getRidesService(parsedQuery.data);

  return res.status(200).json({
    status: 'success',
    rides,
  });
}

export async function getMyRides(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const rides = await getMyRidesService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    rides,
  });
}

export async function getRideById(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  try {
    const ride = await getRideByIdService(parsedId.data);

    return res.status(200).json({
      status: 'success',
      ride,
    });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function updateRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  const parsedBody = updateRideSchema.safeParse(req.body);
  if (!parsedBody.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ride update details',
      errors: parsedBody.error.flatten(),
    });
  }

  try {
    const ride = await updateRideService(
      parsedId.data,
      req.authUser.id,
      req.authUser.role,
      parsedBody.data,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Ride updated successfully.',
      ride,
    });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function deleteRide(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid ride ID.' });
  }

  try {
    await deleteRideService(parsedId.data, req.authUser.id, req.authUser.role);

    return res.status(200).json({
      status: 'success',
      message: 'Ride deleted successfully.',
    });
  } catch (error) {
    if (error instanceof RideServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}
