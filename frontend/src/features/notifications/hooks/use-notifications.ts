import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notifications.api"
import { notificationKeys } from "../api/notification-keys"
import type { NotificationListQuery } from "../schema/notification.schema"

export function useNotifications(params?: NotificationListQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: ({ signal }) => getNotifications(params, signal),
    enabled: options?.enabled ?? true,
  })
}

export function useUnreadNotificationsCount(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async ({ signal }) => {
      const res = await getNotifications({ page: 1, pageSize: 1, unreadOnly: true }, signal, {
        backgroundPoll: true,
      })
      return res.meta.unreadCount
    },
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}
