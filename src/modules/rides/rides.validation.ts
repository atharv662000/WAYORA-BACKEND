import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const createRideSchema = z.object({
  vehicle_id: z.string().uuid(),
  route_id: z.string().uuid(),
  departure_time: z
    .string()
    .datetime({ offset: true })
    .or(z.string().datetime()),
  available_seats: z.number().int().min(0),
  total_seats: z.number().int().positive(),
  price_per_seat: z.number().min(0),
});

export const updateRideSchema = z
  .object({
    departure_time: z
      .string()
      .datetime({ offset: true })
      .or(z.string().datetime())
      .optional(),
    available_seats: z.number().int().min(0).optional(),
    total_seats: z.number().int().positive().optional(),
    price_per_seat: z.number().min(0).optional(),
    status: z
      .enum(['scheduled', 'in_progress', 'completed', 'cancelled'])
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update.',
  });

export const listRidesQuerySchema = z.object({
  route_id: z.string().uuid().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  available_seats: z.coerce.number().int().min(1).optional(),
});
