import { Router } from 'express';
import { getCaptcha } from './captcha.controller.js';

export const captchaRouter = Router();

captchaRouter.get('/', getCaptcha);
