import type { Request, Response } from 'express';
import {
  createVehicleService,
  deleteVehicleService,
  getMyVehiclesService,
  updateVehicleService,
  VehicleServiceError,
} from './vehicles.service.js';
import {
  updateVehicleSchema,
  uuidSchema,
  vehicleSchema,
} from './vehicles.validation.js';

export async function createVehicle(req: Request, res: Response) {
  const validation = vehicleSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid vehicle details.',
      errors: validation.error.issues,
    });
  }

  try {
    const vehicle = await createVehicleService(
      req.authUser!.id,
      validation.data,
    );

    return res.status(201).json({
      status: 'success',
      message: 'Vehicle registered successfully.',
      vehicle,
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return res.status(409).json({
        status: 'error',
        message: 'This vehicle registration number is already registered.',
      });
    }

    console.error('Vehicle registration error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Vehicle registration failed.',
    });
  }
}

export async function getMyVehicles(req: Request, res: Response) {
  try {
    const { count, vehicles } = await getMyVehiclesService({
      id: req.authUser!.id,
      role: req.authUser!.role,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Vehicles fetched successfully.',
      count,
      vehicles,
    });
  } catch (error) {
    console.error('Fetch vehicles error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Unable to fetch vehicles.',
    });
  }
}

export async function updateVehicle(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid vehicle ID.',
    });
  }

  const validation = updateVehicleSchema.safeParse(req.body);

  if (!validation.success || Object.keys(validation.data ?? {}).length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Provide valid vehicle details to update.',
    });
  }

  try {
    const vehicle = await updateVehicleService(
      parsedId.data,
      { id: req.authUser!.id, role: req.authUser!.role },
      validation.data,
    );

    return res.status(200).json({
      status: 'success',
      message: 'Vehicle updated successfully.',
      vehicle,
    });
  } catch (error) {
    if (error instanceof VehicleServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return res.status(409).json({
        status: 'error',
        message: 'This registration number is already in use.',
      });
    }

    console.error('Update vehicle error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Vehicle update failed.',
    });
  }
}

export async function deleteVehicle(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid vehicle ID.',
    });
  }

  try {
    await deleteVehicleService(parsedId.data, {
      id: req.authUser!.id,
      role: req.authUser!.role,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Vehicle deleted successfully.',
    });
  } catch (error) {
    if (error instanceof VehicleServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23503'
    ) {
      return res.status(409).json({
        status: 'error',
        message: 'Cannot delete a vehicle that is referenced by existing rides.',
      });
    }

    console.error('Delete vehicle error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Vehicle deletion failed.',
    });
  }
}
