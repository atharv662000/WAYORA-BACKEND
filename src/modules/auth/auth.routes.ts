import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import { getCaptcha } from '../captcha/captcha.controller.js';
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from './auth.controller.js';

export const authRouter = Router();

authRouter.get('/captcha', getCaptcha);
authRouter.post('/register', registerUser);
authRouter.post('/login', loginUser);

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
