import { apiClient } from "@/lib/api-client"
import { BACKGROUND_POLL_HEADER } from "@/lib/auth-cookie"
import {
  laravelMarkAllReadSchema,
  laravelNotificationItemSchema,
  laravelNotificationListSchema,
  type MarkAllReadResponse,
  type NotificationItem,
  type NotificationListQuery,
  type NotificationListResponse,
} from "../schema/notification.schema"

export interface GetNotificationsOptions {
  /** Tandai request sebagai polling otomatis agar server tidak menggeser idle timeout. */
  backgroundPoll?: boolean
}

export async function getNotifications(
  params?: NotificationListQuery,
  signal?: AbortSignal,
  options?: GetNotificationsOptions,
): Promise<NotificationListResponse> {
  return apiClient.get<NotificationListResponse>("/api/notifications", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: laravelNotificationListSchema,
    signal,
    ...(options?.backgroundPoll ? { headers: { [BACKGROUND_POLL_HEADER]: "1" } } : {}),
  })
}

export async function markNotificationRead(id: string): Promise<NotificationItem> {
  const res = await apiClient.patch<{ data: NotificationItem }>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    undefined,
    {
      schema: laravelNotificationItemSchema,
    },
  )
  return res.data
}

export async function markAllNotificationsRead(): Promise<MarkAllReadResponse> {
  return apiClient.patch<MarkAllReadResponse>("/api/notifications/read-all", undefined, {
    schema: laravelMarkAllReadSchema,
  })
}
