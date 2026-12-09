import type { Request, Response } from 'express';
import { getUserProfileService } from './users.service.js';

export async function getUserProfile(req: Request, res: Response) {
  const userId = req.authUser?.id;

  if (!userId) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized.',
    });
  }

  const user = await getUserProfileService(userId);

  if (!user) {
    return res.status(404).json({
      status: 'error',
      message: 'User not found.',
    });
  }

  return res.status(200).json({
    status: 'success',
    user,
  });
}
