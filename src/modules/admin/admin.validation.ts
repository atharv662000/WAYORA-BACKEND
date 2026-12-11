import { z } from 'zod';

export const uuidSchema = z.string().uuid();

export const listDriversQuerySchema = z.object({
  status: z.enum(['pending', 'verified', 'rejected', 'suspended']).optional(),
});

export const driverDecisionReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters.')
    .max(500)
    .optional(),
});
