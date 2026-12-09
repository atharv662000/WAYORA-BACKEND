import { checkAdminDatabaseConnection } from './admin.repository.js';

export async function getAdminStatusService(adminId: string) {
  const dbConnected = await checkAdminDatabaseConnection();
  return {
    status: dbConnected ? 'ok' : 'degraded',
    adminId,
  };
}

