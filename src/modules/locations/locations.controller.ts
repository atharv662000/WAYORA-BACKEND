import type { Request, Response } from 'express';
import {
  createLocationService,
  getLocationsService,
} from './locations.service.js';
import { locationSchema } from './locations.validation.js';

export async function createLocation(req: Request, res: Response) {
  const parsed = locationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid location details',
      errors: parsed.error.flatten(),
    });
  }

  const location = await createLocationService(parsed.data);

  return res.status(201).json({
    status: 'success',
    message: 'Location created successfully.',
    location,
  });
}

export async function getLocations(_req: Request, res: Response) {
  const { count, locations } = await getLocationsService();

  return res.status(200).json({
    status: 'success',
    count,
    locations,
  });
}
