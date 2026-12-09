import type { Request, Response } from 'express';
import {
  deleteNotificationService,
  getNotificationsService,
  getUnreadCountService,
  markAllAsReadService,
  markAsReadService,
} from './notifications.service.js';
import { uuidSchema } from './notifications.validation.js';

export async function getNotifications(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const notifications = await getNotificationsService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    notifications,
  });
}

export async function getUnreadCount(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const unreadCount = await getUnreadCountService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    unread_count: unreadCount,
  });
}

export async function markAsRead(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid notification ID.' });
  }

  const notification = await markAsReadService(parsedId.data, req.authUser.id);

  if (!notification) {
    return res
      .status(404)
      .json({ status: 'error', message: 'Notification not found.' });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Notification marked as read.',
    notification,
  });
}

export async function markAllAsRead(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const updatedCount = await markAllAsReadService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    message: 'All notifications marked as read.',
    updated_count: updatedCount,
  });
}

export async function deleteNotification(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid notification ID.' });
  }

  const deleted = await deleteNotificationService(
    parsedId.data,
    req.authUser.id,
  );

  if (!deleted) {
    return res
      .status(404)
      .json({ status: 'error', message: 'Notification not found.' });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Notification deleted successfully.',
  });
}
