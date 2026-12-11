import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const createBookingSchema = z.object({
  ride_id: z.string().uuid(),
  seats_booked: z.number().int().positive(),
  pickup_id: z.string().uuid().optional(),
  drop_id: z.string().uuid().optional(),
}).refine(
  ({ pickup_id, drop_id }) =>
    (pickup_id === undefined) === (drop_id === undefined),
  {
    path: ['drop_id'],
    message: 'Pickup and drop-off must be provided together.',
  },
);

export const updateBookingStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});
