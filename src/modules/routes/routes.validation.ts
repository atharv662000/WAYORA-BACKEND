import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const routeSchema = z.object({
  start_location_id: z.string().uuid(),
  end_location_id: z.string().uuid(),
  distance_km: z.number().positive().optional(),
  estimated_minutes: z.number().int().positive().optional(),
});

export const updateRouteSchema = z
  .object({
    start_location_id: z.string().uuid().optional(),
    end_location_id: z.string().uuid().optional(),
    distance_km: z.number().positive().optional(),
    estimated_minutes: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

export const routeStopSchema = z.object({
  location_id: z.string().uuid(),
  stop_order: z.number().int().min(1),
});
