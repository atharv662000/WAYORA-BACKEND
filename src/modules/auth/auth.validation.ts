import { z } from 'zod';

export const registrationSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  email: z.string().trim().email().max(150).optional(),
  password: z.string().min(8).max(72),
  role: z.enum(['driver', 'passenger']).default('passenger'),
  captchaToken: z.string().min(1),
  captcha: z.string().length(6),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(150),
  password: z.string().min(1).max(72),
  captchaToken: z.string().min(1),
  captcha: z.string().length(6),
});
