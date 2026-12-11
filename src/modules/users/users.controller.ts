import type { Request, Response } from 'express';
import {
  changePasswordService,
  getUserProfileService,
  updateUserProfileService,
  UserServiceError,
} from './users.service.js';
import { changePasswordSchema, updateProfileSchema } from './users.validation.js';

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

export async function updateUserProfile(req: Request, res: Response) {
  const userId = req.authUser?.id;
  if (!userId) return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid profile data.', errors: parsed.error.flatten() });
  }
  try {
    const user = await updateUserProfileService(userId, parsed.data);
    return res.status(200).json({ status: 'success', message: 'Profile updated.', user });
  } catch (error) {
    if (error instanceof UserServiceError) return res.status(error.statusCode).json({ status: 'error', message: error.message });
    throw error;
  }
}

export async function changePassword(req: Request, res: Response) {
  const userId = req.authUser?.id;
  if (!userId) return res.status(401).json({ status: 'error', message: 'Unauthorized.' });
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ status: 'error', message: 'Invalid password data.', errors: parsed.error.flatten() });
  }
  try {
    await changePasswordService(userId, parsed.data.current_password, parsed.data.new_password);
    return res.status(200).json({ status: 'success', message: 'Password changed.' });
  } catch (error) {
    if (error instanceof UserServiceError) return res.status(error.statusCode).json({ status: 'error', message: error.message });
    throw error;
  }
}
