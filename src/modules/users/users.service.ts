import { findUserProfileById } from './users.repository.js';

export async function getUserProfileService(userId: string) {
  return findUserProfileById(userId);
}
