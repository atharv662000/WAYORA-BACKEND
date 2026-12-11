import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { changePassword, getUserProfile, updateUserProfile } from './users.controller.js';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, getUserProfile);
usersRouter.put('/me', requireAuth, updateUserProfile);
usersRouter.put('/me/password', requireAuth, changePassword);
