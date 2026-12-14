import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { chmod } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';

const fullName = 'WAYORA Test Admin';
const email = 'testadmin@example.com';
const phone = '9876543212';
const passwordFile = '/tmp/wayora-test-admin-password';

const temporaryPassword =
  randomBytes(18).toString('base64url') + 'A1!';

const client = await pool.connect();

try {
  await client.query('BEGIN');

  const duplicateResult = await client.query<{ id: string }>(
    `SELECT id FROM users
     WHERE phone = $1 OR LOWER(email) = LOWER($2)
     LIMIT 1`,
    [phone, email],
  );

  if ((duplicateResult.rowCount ?? 0) > 0) {
    await client.query('ROLLBACK');
    throw new Error('Duplicate email or mobile number detected. Account not created.');
  }

  const roleResult = await client.query<{ id: string }>(
    `SELECT id FROM user_roles
     WHERE role_name = 'admin'
     LIMIT 1`,
  );

  if ((roleResult.rowCount ?? 0) !== 1) {
    throw new Error('Admin role is missing or ambiguous.');
  }

  const adminRoleId = roleResult.rows[0]!.id;
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);

  const insertResult = await client.query<{
    id: string;
    full_name: string;
    phone: string;
    email: string;
  }>(
    `INSERT INTO users
      (full_name, phone, email, password_hash, role_id,
       is_active, is_verified, verification_status)
     VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, NULL)
     RETURNING id, full_name, phone, email`,
    [fullName, phone, email, passwordHash, adminRoleId],
  );

  await client.query('COMMIT');

  const account = insertResult.rows[0]!;
  await writeFile(passwordFile, temporaryPassword, { encoding: 'utf8', mode: 0o600 });
  await chmod(passwordFile, 0o600);

  console.log(
    JSON.stringify({
      status: 'created',
      accountId: account.id,
      role: 'admin',
    }),
  );
} catch (error) {
  try {
    await client.query('ROLLBACK');
  } catch {
    // Preserve the original failure.
  }
  throw error;
} finally {
  client.release();
  await pool.end();
}
