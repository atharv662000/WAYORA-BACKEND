import { pool } from '../../config/db.js';
import type {
  AdminDriverRecord,
  DriverVerificationStatus,
} from './admin.types.js';

export async function checkAdminDatabaseConnection(): Promise<boolean> {
  const result = await pool.query('SELECT 1');
  return (result.rowCount ?? 0) > 0;
}

const DRIVER_WITH_VEHICLES_SELECT = `
  SELECT
    u.id,
    u.full_name,
    u.phone,
    u.email,
    u.is_active,
    u.is_verified,
    COALESCE(u.verification_status, 'pending') AS verification_status,
    u.verification_reason,
    u.verified_at,
    u.verified_by,
    u.verification_updated_at,
    u.created_at,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', v.id,
            'vehicle_type', v.vehicle_type,
            'brand', v.brand,
            'model', v.model,
            'registration_number', v.registration_number,
            'seating_capacity', v.seating_capacity,
            'created_at', v.created_at
          )
          ORDER BY v.created_at DESC
        )
        FROM vehicles v
        WHERE v.user_id = u.id
      ),
      '[]'::json
    ) AS vehicles
  FROM users u
  JOIN user_roles r ON r.id = u.role_id
  WHERE r.role_name = 'driver'
`;

export async function findDriversForAdmin(
  status?: DriverVerificationStatus,
): Promise<AdminDriverRecord[]> {
  const params: unknown[] = [];
  let filterClause = '';

  if (status) {
    params.push(status);
    filterClause = `AND COALESCE(u.verification_status, 'pending') = $1`;
  }

  const result = await pool.query<AdminDriverRecord>(
    `${DRIVER_WITH_VEHICLES_SELECT}
     ${filterClause}
     ORDER BY u.created_at DESC`,
    params,
  );

  return result.rows;
}

export async function findDriverDetailsById(
  driverId: string,
): Promise<AdminDriverRecord | null> {
  const result = await pool.query<AdminDriverRecord>(
    `${DRIVER_WITH_VEHICLES_SELECT}
     AND u.id = $1
     LIMIT 1`,
    [driverId],
  );

  return result.rows[0] ?? null;
}

export async function updateDriverVerificationStatus(params: {
  driverId: string;
  status: DriverVerificationStatus;
  isVerified: boolean;
  reason: string | null;
  adminId: string;
}): Promise<AdminDriverRecord | null> {
  const result = await pool.query<{ id: string }>(
    `UPDATE users u
     SET verification_status = $1,
         is_verified = $2,
         verification_reason = $3,
         verified_at = CASE WHEN $2 = TRUE THEN NOW() ELSE verified_at END,
         verified_by = $4,
         verification_updated_at = NOW(),
         updated_at = NOW()
     FROM user_roles r
     WHERE u.id = $5
       AND r.id = u.role_id
       AND r.role_name = 'driver'
     RETURNING u.id`,
    [
      params.status,
      params.isVerified,
      params.reason,
      params.adminId,
      params.driverId,
    ],
  );

  if (result.rowCount === 0) {
    return null;
  }

  return findDriverDetailsById(params.driverId);
}

export async function findAdminDashboardStats() {
  const result = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM users) AS total_users,
       (SELECT COUNT(*) FROM users u JOIN user_roles r ON r.id=u.role_id WHERE r.role_name='driver') AS total_drivers,
       (SELECT COUNT(*) FROM users u JOIN user_roles r ON r.id=u.role_id WHERE r.role_name='passenger') AS total_passengers,
       (SELECT COUNT(*) FROM users u JOIN user_roles r ON r.id=u.role_id WHERE r.role_name='driver' AND COALESCE(u.verification_status,'pending')='pending') AS pending_drivers,
       (SELECT COUNT(*) FROM rides) AS total_rides,
       (SELECT COUNT(*) FROM rides WHERE status='scheduled') AS active_rides,
       (SELECT COUNT(*) FROM bookings) AS total_bookings,
       (SELECT COUNT(*) FROM bookings WHERE status='pending') AS pending_bookings,
       (SELECT COUNT(*) FROM reviews) AS total_reviews`
  );
  return result.rows[0];
}

export async function findAdminUsers() {
  const result = await pool.query(
    `SELECT u.id, u.full_name AS name, u.phone AS mobile, u.email,
            r.role_name AS role, u.is_active, u.is_verified,
            u.verification_status, u.created_at, u.updated_at
     FROM users u JOIN user_roles r ON r.id=u.role_id
     ORDER BY u.created_at DESC`
  );
  return result.rows;
}

export async function updateUserModeration(userId: string, active: boolean) {
  const result = await pool.query(
    `UPDATE users SET is_active=$1, updated_at=NOW()
     WHERE id=$2 RETURNING id, full_name, phone, email, is_active`,
    [active, userId],
  );
  return result.rows[0] ?? null;
}

export async function findAdminRides() {
  const result = await pool.query(
    `SELECT r.*, u.full_name AS driver_name
     FROM rides r JOIN users u ON u.id=r.driver_id
     ORDER BY r.created_at DESC`
  );
  return result.rows;
}

export async function updateAdminRideStatus(rideId: string, status: 'scheduled'|'in_progress'|'completed'|'cancelled') {
  const result = await pool.query(
    'UPDATE rides SET status=$1 WHERE id=$2 RETURNING *',
    [status, rideId],
  );
  return result.rows[0] ?? null;
}

export async function findAdminAnnouncements() {
  const result = await pool.query(
    `SELECT id, title, message, audience, published, created_by AS user_id, created_at,
            (SELECT COUNT(*) FROM users u WHERE audience='all'
              OR (audience='driver' AND EXISTS (SELECT 1 FROM user_roles r WHERE r.id=u.role_id AND r.role_name='driver'))
              OR (audience='passenger' AND EXISTS (SELECT 1 FROM user_roles r WHERE r.id=u.role_id AND r.role_name='passenger'))) AS recipients
     FROM announcements ORDER BY created_at DESC`
  );
  return result.rows;
}

export async function createAdminAnnouncement(input: {title:string;message:string;audience:'all'|'driver'|'passenger';published:boolean}, actorId:string) {
  const result = await pool.query(
    `INSERT INTO announcements(title,message,audience,published,created_by)
     VALUES($1,$2,$3,$4,$5) RETURNING *`,
    [input.title,input.message,input.audience,input.published,actorId],
  );
  return result.rows[0];
}

export async function findPlatformSettings() {
  const result = await pool.query('SELECT key, value FROM platform_settings');
  return result.rows;
}

export async function updatePlatformSettings(settings: Record<string,string>, actorId:string) {
  for (const [key,value] of Object.entries(settings)) {
    await pool.query(
      `INSERT INTO platform_settings(key,value,updated_by,updated_at)
       VALUES($1,$2,$3,NOW())
       ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=NOW()`,
      [key,value,actorId],
    );
  }
  return findPlatformSettings();
}

export async function findActivityLogs(limit=100) {
  const result = await pool.query(
    `SELECT al.*, u.full_name AS actor_name
     FROM activity_logs al LEFT JOIN users u ON u.id=al.actor_id
     ORDER BY al.created_at DESC LIMIT $1`,
    [Math.min(limit,500)],
  );
  return result.rows;
}

export async function insertActivity(actorId:string, action:string, entityType:string, entityId?:string, details:object={}) {
  await pool.query(
    `INSERT INTO activity_logs(actor_id,action,entity_type,entity_id,details)
     VALUES($1,$2,$3,$4,$5)`,
    [actorId,action,entityType,entityId ?? null,JSON.stringify(details)],
  );
}

export async function findAdminReports() {
  const result = await pool.query(
    `SELECT
       (SELECT json_agg(x) FROM (
         SELECT to_char(created_at,'YYYY-MM-DD') AS day, COUNT(*)::int AS rides
         FROM rides WHERE created_at >= NOW()-INTERVAL '30 days'
         GROUP BY 1 ORDER BY 1
       ) x) AS daily,
       (SELECT json_agg(x) FROM (
         SELECT status, COUNT(*)::int AS bookings
         FROM bookings GROUP BY status
       ) x) AS bookings,
       (SELECT json_agg(x) FROM (
         SELECT status, COUNT(*)::int AS rides
         FROM rides GROUP BY status
       ) x) AS statuses`
  );
  return result.rows[0];
}
