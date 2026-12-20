import { z } from "zod"

export const notificationDataSchema = z
  .object({
    eventType: z.string().optional(),
    approvalRequestId: z.string().optional(),
    requestType: z.string().optional(),
    requestTypeLabel: z.string().optional(),
    status: z.string().optional(),
    stepOrder: z.number().int().optional(),
    title: z.string().optional(),
    message: z.string().optional(),
    comments: z.string().nullable().optional(),
    actionUrl: z.string().optional(),
  })
  .catchall(z.unknown())

export type NotificationData = z.infer<typeof notificationDataSchema>

export const notificationItemSchema = z.object({
  id: z.string(),
  type: z.string(),
  data: notificationDataSchema,
  readAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
})

export type NotificationItem = z.infer<typeof notificationItemSchema>

export const notificationListMetaSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
})

export type NotificationListMeta = z.infer<typeof notificationListMetaSchema>

export const notificationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  unreadOnly: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .optional()
    .transform((val) => val === true || val === "true" || val === "1"),
})

export type NotificationListQuery = z.input<typeof notificationListQuerySchema>

export const laravelNotificationListSchema = z.object({
  data: z.array(notificationItemSchema),
  meta: notificationListMetaSchema,
})

export type NotificationListResponse = z.infer<typeof laravelNotificationListSchema>

export const laravelNotificationItemSchema = z.object({
  data: notificationItemSchema,
})

export const laravelMarkAllReadSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  meta: z.object({
    updatedCount: z.number().int().nonnegative(),
    unreadCount: z.number().int().nonnegative(),
  }),
})

export type MarkAllReadResponse = z.infer<typeof laravelMarkAllReadSchema>

export const notificationIdSchema = z.string().uuid("ID notifikasi harus berupa UUID yang valid.")

/**
 * Validasi actionUrl notifikasi agar hanya mengizinkan path internal relatif yang aman
 * (mencegah open redirect dan pseudo-protocol seperti javascript:).
 */
export function getSafeNotificationActionUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== "string") {
    return null
  }
  const trimmed = rawUrl.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i)
    if (code <= 31 || code === 127) {
      return null
    }
  }
  return trimmed
}
