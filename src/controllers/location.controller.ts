import type { Request, Response } from 'express';
import { pool } from '../config/db.js';
import { z } from 'zod';

const locationSchema = z.object({
  name: z.string().min(2).max(120),
  city: z.string().max(120).optional(),
  state: z.string().max(120).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export async function createLocation(req: Request, res: Response) {
  const parsed = locationSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid location details',
      errors: parsed.error.flatten(),
    });
  }

  const { name, city, state, latitude, longitude } = parsed.data;

  const result = await pool.query(
    `INSERT INTO locations (name, city, state, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [name, city ?? null, state ?? null, latitude ?? null, longitude ?? null],
  );

  return res.status(201).json({
    status: 'success',
    message: 'Location created successfully.',
    location: result.rows[0],
  });
}

export async function getLocations(_req: Request, res: Response) {
  const result = await pool.query(
    'SELECT * FROM locations ORDER BY name ASC',
  );

  return res.status(200).json({
    status: 'success',
    count: result.rowCount,
    locations: result.rows,
  });
}