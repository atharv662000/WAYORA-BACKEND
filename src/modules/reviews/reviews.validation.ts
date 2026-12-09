import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const createReviewSchema = z.object({
  booking_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().max(2000).optional(),
});
