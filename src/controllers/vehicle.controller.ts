
import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';

const vehicleSchema = z.object({
  vehicle_type: z.string().trim().min(2).max(30),
  brand: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  registration_number: z.string().trim().min(4).max(30).transform((value) => value.toUpperCase()),
  seating_capacity: z.number().int().min(1).max(20),
});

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
    const { vehicle_type, brand, model, registration_number, seating_capacity } =
      validation.data;

    const result = await pool.query(
      `INSERT INTO vehicles
        (user_id, vehicle_type, brand, model, registration_number, seating_capacity)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, vehicle_type, brand, model,
                 registration_number, seating_capacity, created_at`,
      [
        req.authUser!.id,
        vehicle_type,
        brand ?? null,
        model ?? null,
        registration_number,
        seating_capacity,
      ],
    );

    return res.status(201).json({
      status: 'success',
      message: 'Vehicle registered successfully.',
      vehicle: result.rows[0],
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
    const result = await pool.query(
      `SELECT id, vehicle_type, brand, model,
              registration_number, seating_capacity, created_at
       FROM vehicles
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.authUser!.id],
    );

    return res.status(200).json({
      status: 'success',
      message: 'Vehicles fetched successfully.',
      count: result.rowCount,
      vehicles: result.rows,
    });
  } catch (error) {
    console.error('Fetch vehicles error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Unable to fetch vehicles.',
    });
  }
}


const updateVehicleSchema = vehicleSchema.partial();

export async function updateVehicle(req: Request, res: Response) {
  const validation = updateVehicleSchema.safeParse(req.body);

  if (!validation.success || Object.keys(validation.data ?? {}).length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Provide valid vehicle details to update.',
    });
  }

  try {
    const { id } = req.params;
    const data = validation.data;

    const result = await pool.query(
      `UPDATE vehicles
       SET vehicle_type = COALESCE($1, vehicle_type),
           brand = COALESCE($2, brand),
           model = COALESCE($3, model),
           registration_number = COALESCE($4, registration_number),
           seating_capacity = COALESCE($5, seating_capacity)
       WHERE id = $6 AND user_id = $7
       RETURNING id, user_id, vehicle_type, brand, model,
                 registration_number, seating_capacity, created_at`,
      [
        data.vehicle_type ?? null,
        data.brand ?? null,
        data.model ?? null,
        data.registration_number ?? null,
        data.seating_capacity ?? null,
        id,
        req.authUser!.id,
      ],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Vehicle not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Vehicle updated successfully.',
      vehicle: result.rows[0],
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
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM vehicles
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, req.authUser!.id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Vehicle not found.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Vehicle deleted successfully.',
    });
  } catch (error) {
    console.error('Delete vehicle error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Vehicle deletion failed.',
    });
  }
}
