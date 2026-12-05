import type { Request, Response } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';

const uuidSchema = z.string().uuid();

export async function getNotifications(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const result = await pool.query(
    `SELECT *
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    notifications: result.rows,
  });
}

export async function getUnreadCount(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const result = await pool.query(
    `SELECT COUNT(*)::int AS unread_count
     FROM notifications
     WHERE user_id = $1 AND is_read = false`,
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    unread_count: result.rows[0].unread_count,
  });
}

export async function markAsRead(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid notification ID.' });
  }

  const result = await pool.query(
    `UPDATE notifications
     SET is_read = true
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [parsedId.data, req.authUser.id],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Notification not found.' });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Notification marked as read.',
    notification: result.rows[0],
  });
}

export async function markAllAsRead(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const result = await pool.query(
    `UPDATE notifications
     SET is_read = true
     WHERE user_id = $1 AND is_read = false`,
    [req.authUser.id],
  );

  return res.status(200).json({
    status: 'success',
    message: 'All notifications marked as read.',
    updated_count: result.rowCount ?? 0,
  });
}

export async function deleteNotification(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid notification ID.' });
  }

  const result = await pool.query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING id',
    [parsedId.data, req.authUser.id],
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ status: 'error', message: 'Notification not found.' });
  }

  return res.status(200).json({
    status: 'success',
    message: 'Notification deleted successfully.',
  });
}
