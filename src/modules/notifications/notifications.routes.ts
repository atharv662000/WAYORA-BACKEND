import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  deleteNotification,
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
} from './notifications.controller.js';

export const notificationRouter = Router();

notificationRouter.get('/', requireAuth, getNotifications);
notificationRouter.get('/unread-count', requireAuth, getUnreadCount);
notificationRouter.put('/read-all', requireAuth, markAllAsRead);
notificationRouter.put('/:id/read', requireAuth, markAsRead);
notificationRouter.delete('/:id', requireAuth, deleteNotification);
