import type { Request, Response } from 'express';
import { pool } from '../config/db.js';
import { z } from 'zod';

const routeSchema = z.object({
  start_location_id: z.string().uuid(),
  end_location_id: z.string().uuid(),
  distance_km: z.number().positive().optional(),
  estimated_minutes: z.number().int().positive().optional(),
});

export async function createRoute(req: Request, res: Response) {
  const parsed = routeSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route details',
      errors: parsed.error.flatten(),
    });
  }

  const {
    start_location_id,
    end_location_id,
    distance_km,
    estimated_minutes,
  } = parsed.data;

  if (start_location_id === end_location_id) {
    return res.status(400).json({
      status: 'error',
      message: 'Start and end locations cannot be the same.',
    });
  }

  const result = await pool.query(
    `INSERT INTO routes
      (start_location_id, end_location_id, distance_km, estimated_minutes)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      start_location_id,
      end_location_id,
      distance_km ?? null,
      estimated_minutes ?? null,
    ],
  );

  return res.status(201).json({
    status: 'success',
    message: 'Route created successfully.',
    route: result.rows[0],
  });
}

const uuidSchema = z.string().uuid();

const updateRouteSchema = z
  .object({
    start_location_id: z.string().uuid().optional(),
    end_location_id: z.string().uuid().optional(),
    distance_km: z.number().positive().optional(),
    estimated_minutes: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

const routeStopSchema = z.object({
  location_id: z.string().uuid(),
  stop_order: z.number().int().min(1),
});

export async function getRoutes(_req: Request, res: Response) {
  const result = await pool.query(
    `SELECT
       r.*,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM routes r
     LEFT JOIN locations sl ON sl.id = r.start_location_id
     LEFT JOIN locations el ON el.id = r.end_location_id
     ORDER BY r.created_at DESC`,
  );

  return res.status(200).json({
    status: 'success',
    routes: result.rows,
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

  const routeResult = await pool.query(
    `SELECT
       r.*,
       sl.name AS start_location_name,
       sl.city AS start_city,
       el.name AS end_location_name,
       el.city AS end_city
     FROM routes r
     LEFT JOIN locations sl ON sl.id = r.start_location_id
     LEFT JOIN locations el ON el.id = r.end_location_id
     WHERE r.id = $1`,
    [parsedId.data],
  );

  if (routeResult.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  const stopsResult = await pool.query(
    `SELECT
       rs.id,
       rs.route_id,
       rs.location_id,
       rs.stop_order,
       l.name AS location_name,
       l.city,
       l.state,
       l.latitude,
       l.longitude
     FROM route_stops rs
     JOIN locations l ON l.id = rs.location_id
     WHERE rs.route_id = $1
     ORDER BY rs.stop_order ASC`,
    [parsedId.data],
  );

  return res.status(200).json({
    status: 'success',
    route: {
      ...routeResult.rows[0],
      stops: stopsResult.rows,
    },
  });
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

  const existing = await pool.query(
    'SELECT start_location_id, end_location_id FROM routes WHERE id = $1',
    [parsedId.data],
  );

  if (existing.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  const nextStart = parsedBody.data.start_location_id ?? existing.rows[0].start_location_id;
  const nextEnd = parsedBody.data.end_location_id ?? existing.rows[0].end_location_id;

  if (nextStart && nextEnd && nextStart === nextEnd) {
    return res.status(400).json({
      status: 'error',
      message: 'Start and end locations cannot be the same.',
    });
  }

  const result = await pool.query(
    `UPDATE routes
     SET
       start_location_id = COALESCE($1, start_location_id),
       end_location_id = COALESCE($2, end_location_id),
       distance_km = COALESCE($3, distance_km),
       estimated_minutes = COALESCE($4, estimated_minutes)
     WHERE id = $5
     RETURNING *`,
    [
      parsedBody.data.start_location_id ?? null,
      parsedBody.data.end_location_id ?? null,
      parsedBody.data.distance_km ?? null,
      parsedBody.data.estimated_minutes ?? null,
      parsedId.data,
    ],
  );

  return res.status(200).json({
    status: 'success',
    message: 'Route updated successfully.',
    route: result.rows[0],
  });
}

export async function deleteRoute(req: Request, res: Response) {
  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid route ID.',
    });
  }

  const result = await pool.query('DELETE FROM routes WHERE id = $1 RETURNING id', [parsedId.data]);

  if (result.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Route deleted successfully.',
  });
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

  const routeExists = await pool.query('SELECT id FROM routes WHERE id = $1', [parsedId.data]);
  if (routeExists.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO route_stops (route_id, location_id, stop_order)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [parsedId.data, parsedBody.data.location_id, parsedBody.data.stop_order],
    );

    return res.status(201).json({
      status: 'success',
      message: 'Route stop added successfully.',
      stop: result.rows[0],
    });
  } catch (error: unknown) {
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

  const routeExists = await pool.query('SELECT id FROM routes WHERE id = $1', [parsedId.data]);
  if (routeExists.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route not found.',
    });
  }

  const result = await pool.query(
    `SELECT
       rs.id,
       rs.route_id,
       rs.location_id,
       rs.stop_order,
       l.name AS location_name,
       l.city,
       l.state,
       l.latitude,
       l.longitude
     FROM route_stops rs
     JOIN locations l ON l.id = rs.location_id
     WHERE rs.route_id = $1
     ORDER BY rs.stop_order ASC`,
    [parsedId.data],
  );

  return res.status(200).json({
    status: 'success',
    stops: result.rows,
  });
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

  const result = await pool.query(
    'DELETE FROM route_stops WHERE id = $1 AND route_id = $2 RETURNING id',
    [parsedStopId.data, parsedRouteId.data],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({
      status: 'error',
      message: 'Route stop not found.',
    });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Route stop deleted successfully.',
  });
}
