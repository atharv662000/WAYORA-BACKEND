import { createNotification } from '../../utils/notify.js';
import {
  checkAdminDatabaseConnection,
  createAdminAnnouncement,
  findActivityLogs,
  findDriverDetailsById,
  findDriversForAdmin,
  findAdminDashboardStats,
  findAdminUsers,
  findAdminRides,
  findAdminAnnouncements,
  findPlatformSettings,
  findAdminReports,
  insertActivity,
  updateAdminRideStatus,
  updateUserModeration,
  updatePlatformSettings,
  updateDriverVerificationStatus,
} from './admin.repository.js';
import type { DriverVerificationStatus } from './admin.types.js';

export class AdminServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export async function getAdminStatusService(adminId: string) {
  const dbConnected = await checkAdminDatabaseConnection();
  return {
    status: dbConnected ? 'ok' : 'degraded',
    adminId,
  };
}

export async function listDriversService(status?: DriverVerificationStatus) {
  return findDriversForAdmin(status);
}

export async function getDriverDetailsService(driverId: string) {
  const driver = await findDriverDetailsById(driverId);
  if (!driver) {
    throw new AdminServiceError(404, 'Driver not found.');
  }
  return driver;
}

export async function approveDriverService(driverId: string, adminId: string) {
  const existing = await findDriverDetailsById(driverId);
  if (!existing) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  if (existing.verification_status === 'verified') {
    throw new AdminServiceError(400, 'Driver is already verified.');
  }

  const updated = await updateDriverVerificationStatus({
    driverId,
    status: 'verified',
    isVerified: true,
    reason: null,
    adminId,
  });

  if (!updated) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  await createNotification({
    userId: driverId,
    title: 'Driver Account Verified',
    message:
      'Your driver account has been verified by an administrator. You can now publish rides directly.',
    type: 'driver_verified',
    relatedId: driverId,
  });

  return updated;
}

export async function rejectDriverService(
  driverId: string,
  adminId: string,
  reason?: string,
) {
  const existing = await findDriverDetailsById(driverId);
  if (!existing) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  if (existing.verification_status === 'rejected') {
    throw new AdminServiceError(400, 'Driver is already rejected.');
  }

  const finalReason =
    reason?.trim() || 'Driver verification rejected by administrator.';

  const updated = await updateDriverVerificationStatus({
    driverId,
    status: 'rejected',
    isVerified: false,
    reason: finalReason,
    adminId,
  });

  if (!updated) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  await createNotification({
    userId: driverId,
    title: 'Driver Verification Rejected',
    message: `Your driver verification was rejected: ${finalReason}`,
    type: 'driver_rejected',
    relatedId: driverId,
  });

  return updated;
}

export async function suspendDriverService(
  driverId: string,
  adminId: string,
  reason?: string,
) {
  const existing = await findDriverDetailsById(driverId);
  if (!existing) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  if (existing.verification_status === 'suspended') {
    throw new AdminServiceError(400, 'Driver is already suspended.');
  }

  const finalReason =
    reason?.trim() || 'Driver account suspended by administrator.';

  const updated = await updateDriverVerificationStatus({
    driverId,
    status: 'suspended',
    isVerified: false,
    reason: finalReason,
    adminId,
  });

  if (!updated) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  await createNotification({
    userId: driverId,
    title: 'Driver Account Suspended',
    message: `Your driver account has been suspended: ${finalReason}`,
    type: 'driver_suspended',
    relatedId: driverId,
  });

  return updated;
}

export async function reactivateDriverService(
  driverId: string,
  adminId: string,
) {
  const existing = await findDriverDetailsById(driverId);
  if (!existing) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  if (existing.verification_status === 'verified') {
    throw new AdminServiceError(400, 'Driver is already active and verified.');
  }

  if (existing.verification_status === 'pending') {
    throw new AdminServiceError(
      400,
      'Pending drivers must be approved via verify endpoint.',
    );
  }

  const updated = await updateDriverVerificationStatus({
    driverId,
    status: 'verified',
    isVerified: true,
    reason: null,
    adminId,
  });

  if (!updated) {
    throw new AdminServiceError(404, 'Driver not found.');
  }

  await createNotification({
    userId: driverId,
    title: 'Driver Account Reactivated',
    message:
      'Your driver account has been reactivated. You can now publish rides directly.',
    type: 'driver_reactivated',
    relatedId: driverId,
  });

  return updated;
}

export async function getDashboardService() {
  return findAdminDashboardStats();
}

export async function listAdminUsersService() {
  return findAdminUsers();
}

export async function moderateUserService(actorId:string, userId:string, active:boolean) {
  const updated = await updateUserModeration(userId, active);
  if (!updated) throw new AdminServiceError(404, 'User not found.');
  await insertActivity(actorId, active ? 'reactivated_user' : 'deactivated_user', 'user', userId);
  return updated;
}

export async function listAdminRidesService() {
  return findAdminRides();
}

export async function updateAdminRideStatusService(actorId:string, rideId:string, status:'scheduled'|'in_progress'|'completed'|'cancelled') {
  const ride = await updateAdminRideStatus(rideId, status);
  if (!ride) throw new AdminServiceError(404, 'Ride not found.');
  await insertActivity(actorId, 'updated_ride_status', 'ride', rideId, { status });
  return ride;
}

export async function listAnnouncementsService() {
  return findAdminAnnouncements();
}

export async function createAnnouncementService(actorId:string, input:{title:string;message:string;audience:'all'|'driver'|'passenger';published:boolean}) {
  const created = await createAdminAnnouncement(input, actorId);
  await insertActivity(actorId, 'created_announcement', 'announcement', created.id);
  return created;
}

export async function getPlatformSettingsService() {
  const rows = await findPlatformSettings();
  const result: Record<string,string> = {};
  for (const row of rows) result[row.key] = row.value;
  return result;
}

export async function updatePlatformSettingsService(actorId:string, settings:Record<string,string>) {
  await insertActivity(actorId, 'updated_platform_settings', 'platform', undefined, Object.keys(settings));
  return updatePlatformSettings(settings, actorId);
}

export async function getActivityLogsService(limit=100) {
  return findActivityLogs(limit);
}

export async function getAdminReportsService() {
  return findAdminReports();
}
