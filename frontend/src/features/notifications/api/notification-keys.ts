import { createQueryKeyFactory } from "@/lib/query-keys"
import type { NotificationListQuery } from "../schema/notification.schema"

export const notificationKeys = createQueryKeyFactory<
  "notifications",
  NotificationListQuery | undefined,
  NotificationListQuery | undefined,
  string,
  { unreadCount: () => readonly ["notifications", "unread-count"] }
>("notifications", {
  unreadCount: () => ["notifications", "unread-count"] as const,
})
