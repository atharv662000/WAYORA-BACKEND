import { pool } from '../config/db.js';

interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: string;
  relatedId?: string | null;
}

export async function createNotification({
  userId,
  title,
  message,
  type,
  relatedId = null,
}: CreateNotificationInput): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, related_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, title, message, type, relatedId],
    );
  } catch (error) {
    console.error('Failed to create notification:', error instanceof Error ? error.message : error);
  }
}

interface NotifyRidePassengersInput {
  rideId: string;
  excludeUserId?: string;
  title: string;
  message: string;
  type: string;
}

export async function notifyRidePassengers({
  rideId,
  excludeUserId,
  title,
  message,
  type,
}: NotifyRidePassengersInput): Promise<void> {
  try {
    const result = await pool.query(
      `SELECT DISTINCT passenger_id
       FROM bookings
       WHERE ride_id = $1 AND status IN ('pending', 'confirmed')`,
      [rideId],
    );

    const recipients = result.rows
      .map((row) => row.passenger_id as string)
      .filter((id) => id !== excludeUserId);

    await Promise.all(
      recipients.map((userId) =>
        createNotification({
          userId,
          title,
          message,
          type,
          relatedId: rideId,
        }),
      ),
    );
  } catch (error) {
    console.error(
      'Failed to notify ride passengers:',
      error instanceof Error ? error.message : error,
    );
  }
}
