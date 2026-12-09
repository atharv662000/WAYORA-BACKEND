import { pool } from '../../config/db.js';

export async function checkAdminDatabaseConnection(): Promise<boolean> {
  const result = await pool.query('SELECT 1');
  return (result.rowCount ?? 0) > 0;
}
