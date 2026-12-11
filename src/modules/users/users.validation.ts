import { z } from 'zod';

export const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/).optional(),
  email: z.string().trim().email().max(150).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one profile field is required.');

export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(72),
  new_password: z.string().min(8).max(72),
});
