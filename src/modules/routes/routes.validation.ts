import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const routeSchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  start_location_id: z.string().uuid(),
  end_location_id: z.string().uuid(),
  distance_km: z.number().positive().optional(),
  estimated_minutes: z.number().int().positive().optional(),
  active: z.boolean().optional(),
  intermediate_stop_ids: z.array(z.string().uuid()).max(100).optional(),
  create_reverse: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.start_location_id === data.end_location_id) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Start and end locations cannot be the same.',
      path: ['end_location_id'],
    });
  }
  const stops = data.intermediate_stop_ids ?? [];
  if (new Set(stops).size !== stops.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A stop cannot appear twice.',
      path: ['intermediate_stop_ids'],
    });
  }
  if (stops.includes(data.start_location_id) || stops.includes(data.end_location_id)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'An intermediate stop cannot equal the start or destination.',
      path: ['intermediate_stop_ids'],
    });
  }
});

export const updateRouteSchema = z
  .object({
    name: z.string().trim().min(3).max(100).optional(),
    start_location_id: z.string().uuid().optional(),
    end_location_id: z.string().uuid().optional(),
    distance_km: z.number().positive().optional(),
    estimated_minutes: z.number().int().positive().optional(),
    active: z.boolean().optional(),
    intermediate_stop_ids: z.array(z.string().uuid()).max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.start_location_id &&
      data.end_location_id &&
      data.start_location_id === data.end_location_id
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Start and end locations cannot be the same.',
        path: ['end_location_id'],
      });
    }
    const stops = data.intermediate_stop_ids ?? [];
    if (new Set(stops).size !== stops.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A stop cannot appear twice.',
        path: ['intermediate_stop_ids'],
      });
    }
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

export const routeStopSchema = z.object({
  location_id: z.string().uuid(),
  stop_order: z.number().int().min(1),
});
