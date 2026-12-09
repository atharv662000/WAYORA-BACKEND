import { z } from 'zod';

export const verifyCaptchaSchema = z.object({
  token: z.string().min(1),
  answer: z.string().length(6),
});
