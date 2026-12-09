import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { getUserProfile } from './users.controller.js';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, getUserProfile);
