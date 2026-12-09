import {
  countUnreadNotifications,
  deleteNotificationById,
  findNotificationsByUserId,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from './notifications.repository.js';

export async function getNotificationsService(userId: string) {
  return findNotificationsByUserId(userId);
}

export async function getUnreadCountService(userId: string) {
  return countUnreadNotifications(userId);
}

export async function markAsReadService(id: string, userId: string) {
  return markNotificationAsRead(id, userId);
}

export async function markAllAsReadService(userId: string) {
  return markAllNotificationsAsRead(userId);
}

export async function deleteNotificationService(id: string, userId: string) {
  return deleteNotificationById(id, userId);
}
