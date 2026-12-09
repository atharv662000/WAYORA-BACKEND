import { pool } from '../../config/db.js';
import type {
  AuthUserRecord,
  CurrentUserRecord,
  LoginUserRecord,
} from './auth.types.js';

export async function createUserWithRole(params: {
  full_name: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  role: string;
}): Promise<AuthUserRecord | null> {
  const result = await pool.query<AuthUserRecord>(
    `INSERT INTO users
      (full_name, phone, email, password_hash, role_id)
     SELECT $1, $2, $3, $4, id
     FROM user_roles
     WHERE role_name = $5
     RETURNING id, full_name, phone, email, role_id, created_at`,
    [
      params.full_name,
      params.phone,
      params.email,
      params.passwordHash,
      params.role,
    ],
  );

  return result.rows[0] ?? null;
}

export async function findRoleNameById(roleId: string): Promise<string | null> {
  const result = await pool.query<{ role_name: string }>(
    'SELECT role_name FROM user_roles WHERE id = $1',
    [roleId],
  );

  return result.rows[0]?.role_name ?? null;
}

export async function findUserForLogin(
  identifier: string,
): Promise<LoginUserRecord | null> {
  const result = await pool.query<LoginUserRecord>(
    `SELECT u.id, u.full_name, u.phone, u.email,
            u.password_hash, u.is_active, r.role_name
     FROM users u
     LEFT JOIN user_roles r ON r.id = u.role_id
     WHERE u.phone = $1 OR LOWER(u.email) = LOWER($1)
     LIMIT 1`,
    [identifier],
  );

  return result.rows[0] ?? null;
}

export async function findActiveUserById(
  userId: string,
): Promise<CurrentUserRecord | null> {
  const result = await pool.query<CurrentUserRecord>(
    `SELECT u.id, u.full_name, u.phone, u.email,
            r.role_name AS role
     FROM users u
     JOIN user_roles r ON r.id = u.role_id
     WHERE u.id = $1 AND u.is_active = true
     LIMIT 1`,
    [userId],
  );

  return result.rows[0] ?? null;
}
