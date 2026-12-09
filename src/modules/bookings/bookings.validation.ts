import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const createBookingSchema = z.object({
  ride_id: z.string().uuid(),
  seats_booked: z.number().int().positive(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});
