import { randomBytes } from 'node:crypto';
import { chmod, writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';

const email = 'testadmin@example.com';
const phone = '9876543212';
const passwordFile = '/tmp/wayora-test-admin-reset-password';
const temporaryPassword = randomBytes(18).toString('base64url') + 'A1!';

const client = await pool.connect();

try {
  await client.query('BEGIN');

  const result = await client.query<{
    id: string;
    role_name: string;
  }>(
    `SELECT u.id, r.role_name
     FROM users u
     JOIN user_roles r ON r.id = u.role_id
     WHERE u.phone = $1
       AND LOWER(u.email) = LOWER($2)
     LIMIT 2`,
    [phone, email],
  );

  if ((result.rowCount ?? 0) !== 1) {
    throw new Error(
      (result.rowCount ?? 0) === 0
        ? 'Test admin account not found.'
        : 'Multiple test admin accounts found.',
    );
  }

  const account = result.rows[0]!;
  if (account.role_name !== 'admin') {
    throw new Error('The exact account does not have the admin role.');
  }

  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const updated = await client.query(
    `UPDATE users
     SET password_hash = $1,
         updated_at = NOW()
     WHERE id = $2
       AND phone = $3
       AND LOWER(email) = LOWER($4)
       AND role_id = (SELECT id FROM user_roles WHERE role_name = 'admin')
     RETURNING id`,
    [passwordHash, account.id, phone, email],
  );

  if ((updated.rowCount ?? 0) !== 1) {
    throw new Error('Password update affected an unexpected number of rows.');
  }

  await client.query('COMMIT');
  await writeFile(passwordFile, temporaryPassword, { encoding: 'utf8', mode: 0o600 });
  await chmod(passwordFile, 0o600);

  console.log(JSON.stringify({
    status: 'password_reset',
    accountId: account.id,
    role: 'admin',
  }));
} catch (error) {
  try {
    await client.query('ROLLBACK');
  } catch {
    // Preserve the original error.
  }
  throw error;
} finally {
  client.release();
  await pool.end();
}
