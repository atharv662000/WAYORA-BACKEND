import { pool } from '../../config/db.js';
import type { UserProfile } from './users.types.js';

export async function findUserProfileById(
  userId: string,
): Promise<UserProfile | null> {
  const result = await pool.query<UserProfile>(
    `SELECT u.id, u.full_name, u.phone, u.email, r.role_name AS role
     FROM users u
     JOIN user_roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.is_active = true
     LIMIT 1`,
    [userId],
  );

  return result.rows[0] ?? null;
}
