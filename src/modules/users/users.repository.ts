import { pool } from '../../config/db.js';
import type { UserProfile } from './users.types.js';

export async function findUserProfileById(
  userId: string,
): Promise<UserProfile | null> {
  const result = await pool.query<UserProfile>(
    `SELECT u.id, u.full_name, u.phone, u.email, r.role_name AS role,
            u.is_verified, u.verification_status, u.verification_reason, u.verified_at
     FROM users u
     JOIN user_roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.is_active = true
     LIMIT 1`,
    [userId],
  );

  return result.rows[0] ?? null;
}

export async function updateUserProfile(
  userId: string,
  input: { full_name?: string; phone?: string; email?: string | null },
): Promise<UserProfile | null> {
  const result = await pool.query<UserProfile>(
    `UPDATE users u
     SET full_name = COALESCE($1, u.full_name),
         phone = COALESCE($2, u.phone),
         email = CASE WHEN $3::boolean THEN $4 ELSE u.email END,
         updated_at = NOW()
     FROM user_roles r
     WHERE u.id = $5
       AND r.id = u.role_id
       AND u.is_active = true
     RETURNING u.id, u.full_name, u.phone, u.email,
               r.role_name AS role, u.is_verified,
               u.verification_status, u.verification_reason, u.verified_at`,
    [
      input.full_name ?? null,
      input.phone ?? null,
      Object.prototype.hasOwnProperty.call(input, 'email'),
      input.email ?? null,
      userId,
    ],
  );
  return result.rows[0] ?? null;
}

export async function findPasswordHashById(userId: string) {
  const result = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1 AND is_active = true',
    [userId],
  );
  return result.rows[0]?.password_hash ?? null;
}

export async function updatePasswordHash(userId: string, passwordHash: string) {
  await pool.query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
    [passwordHash, userId],
  );
}
