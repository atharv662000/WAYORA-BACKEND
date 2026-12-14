import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import { getCaptcha } from '../captcha/captcha.controller.js';
import { createRateLimit } from '../../middleware/rateLimit.middleware.js';
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from './auth.controller.js';

export const authRouter = Router();

export const loginRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please try again later.',
});

export const registrationRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many registration attempts. Please try again later.',
});

authRouter.get('/captcha', createRateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: 'Too many CAPTCHA requests. Please try again later.',
}), getCaptcha);
authRouter.post('/register', registrationRateLimit, registerUser);
authRouter.post('/login', loginRateLimit, loginUser);

authRouter.get('/me', requireAuth, getCurrentUser);

authRouter.get(
  '/admin-test',
  requireAuth,
  allowRoles('admin'),
  (req, res) => {
    res.status(200).json({
      status: 'success',
      message: 'Admin access granted.',
      user: req.authUser,
    });
  },
);
