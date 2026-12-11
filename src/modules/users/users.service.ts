import bcrypt from 'bcryptjs';
import {
  findUserProfileById,
  findPasswordHashById,
  updatePasswordHash,
  updateUserProfile,
} from './users.repository.js';

export class UserServiceError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

export async function getUserProfileService(userId: string) {
  return findUserProfileById(userId);
}

export async function updateUserProfileService(
  userId: string,
  input: { full_name?: string; phone?: string; email?: string | null },
) {
  try {
    const user = await updateUserProfile(userId, input);
    if (!user) throw new UserServiceError(404, 'User not found.');
    return user;
  } catch (error) {
    if (error instanceof UserServiceError) throw error;
    if (error instanceof Error && error.message.includes('duplicate key')) {
      throw new UserServiceError(409, 'Phone number or email is already in use.');
    }
    throw error;
  }
}

export async function changePasswordService(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const passwordHash = await findPasswordHashById(userId);
  if (!passwordHash) throw new UserServiceError(404, 'User not found.');
  if (!(await bcrypt.compare(currentPassword, passwordHash))) {
    throw new UserServiceError(401, 'Current password is incorrect.');
  }
  if (currentPassword === newPassword) {
    throw new UserServiceError(400, 'New password must differ from the current password.');
  }
  await updatePasswordHash(userId, await bcrypt.hash(newPassword, 12));
}
