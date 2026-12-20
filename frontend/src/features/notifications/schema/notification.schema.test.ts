import { describe, expect, it } from "vitest"
import {
  getSafeNotificationActionUrl,
  notificationIdSchema,
  notificationListQuerySchema,
} from "./notification.schema"

describe("notification schemas (EMPTRACK-199)", () => {
  it("allows safe internal relative paths and blocks open redirects or pseudo-protocols", () => {
    expect(getSafeNotificationActionUrl("/approvals/42")).toBe("/approvals/42")
    expect(getSafeNotificationActionUrl("/assets/10?tab=history")).toBe("/assets/10?tab=history")
    expect(getSafeNotificationActionUrl("//evil.com/phish")).toBeNull()
    expect(getSafeNotificationActionUrl("javascript:alert(1)")).toBeNull()
    expect(getSafeNotificationActionUrl("https://evil.com/approvals/1")).toBeNull()
    expect(getSafeNotificationActionUrl("/\\evil.com")).toBeNull()
    expect(getSafeNotificationActionUrl("/ok\u0000bad")).toBeNull()
    expect(getSafeNotificationActionUrl(null)).toBeNull()
  })

  it("coerces notification query parameters safely", () => {
    const parsed = notificationListQuerySchema.safeParse({
      page: "2",
      pageSize: "15",
      unreadOnly: "true",
    })
    expect(parsed.success).toBe(true)
    expect(parsed.data).toEqual({ page: 2, pageSize: 15, unreadOnly: true })
  })

  it("validates UUID notification IDs", () => {
    expect(notificationIdSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success).toBe(
      true,
    )
    expect(notificationIdSchema.safeParse("not-a-uuid").success).toBe(false)
  })
})
