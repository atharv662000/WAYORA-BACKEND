import { pool } from '../../config/db.js';
import type { NotificationRecord } from './notifications.types.js';

export async function findNotificationsByUserId(
  userId: string,
): Promise<NotificationRecord[]> {
  const result = await pool.query<NotificationRecord>(
    `SELECT *
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows;
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const result = await pool.query<{ unread_count: number }>(
    `SELECT COUNT(*)::int AS unread_count
     FROM notifications
     WHERE user_id = $1 AND is_read = false`,
    [userId],
  );
  return result.rows[0]!.unread_count;
}

export async function markNotificationAsRead(
  id: string,
  userId: string,
): Promise<NotificationRecord | null> {
  const result = await pool.query<NotificationRecord>(
    `UPDATE notifications
     SET is_read = true
     WHERE id = $1 AND user_id = $2
     RETURNING *`,
    [id, userId],
  );
  return result.rows[0] ?? null;
}

export async function markAllNotificationsAsRead(
  userId: string,
): Promise<number> {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = true
     WHERE user_id = $1 AND is_read = false`,
    [userId],
  );
  return result.rowCount ?? 0;
}

export async function deleteNotificationById(
  id: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId],
  );
  return (result.rowCount ?? 0) > 0;
}
