import { z } from 'zod';

export const locationSchema = z.object({
  name: z.string().min(2).max(120),
  city: z.string().max(120).optional(),
  state: z.string().max(120).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});
