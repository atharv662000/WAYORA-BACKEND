import type { Request, Response } from 'express';
import { getAdminStatusService } from './admin.service.js';

export async function getAdminStatus(req: Request, res: Response) {
  const adminId = req.authUser?.id;

  if (!adminId) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized.',
    });
  }

  const result = await getAdminStatusService(adminId);
  return res.status(200).json({
    status: 'success',
    data: result,
  });
}
