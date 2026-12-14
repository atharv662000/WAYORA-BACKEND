import { Router } from 'express';
import { getCaptcha } from './captcha.controller.js';
import { createRateLimit } from '../../middleware/rateLimit.middleware.js';

export const captchaRouter = Router();

captchaRouter.get('/', createRateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: 'Too many CAPTCHA requests. Please try again later.',
}), getCaptcha);
