import { apiRequest } from "@/api/client";

export type NotificationSettings = {
  expenseAlert: boolean;
  joinAlert: boolean;
};

type PageResponse<T> = {
  content: T[];
};

export type NotificationItem = {
  id: number;
};

export function getNotificationSettings() {
  return apiRequest<NotificationSettings>("/api/notifications/me/settings");
}

export function updateNotificationSettings(settings: NotificationSettings) {
  return apiRequest<void>("/api/notifications/me/settings", {
    method: "PUT",
    body: settings,
  });
}

export function getMyNotifications(page: number = 0, size: number = 10) {
  return apiRequest<PageResponse<NotificationItem>>(`/api/notifications/me?page=${page}&size=${size}`);
}

export function readAllNotifications() {
  return apiRequest<void>("/api/notifications/me/read-all", {
    method: "PUT",
  });
}
