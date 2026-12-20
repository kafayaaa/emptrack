import React from "react"
import { describe, expect, it, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import * as notificationHooks from "../hooks/use-notifications"
import { NotificationsPanel } from "./notifications-panel"

function renderPanel(compact = false) {
  const queryClient = new QueryClient()
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <NotificationsPanel compact={compact} />
    </QueryClientProvider>,
  )
}

describe("NotificationsPanel (EMPTRACK-199)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders notifications safely and strips unsafe actionUrl schemes", () => {
    vi.spyOn(notificationHooks, "useNotifications").mockReturnValue({
      data: {
        data: [
          {
            id: "uuid-1",
            type: "App\\Notifications\\ApprovalRequestedNotification",
            data: {
              title: "Approval Required: Leave #1",
              message: "Sari submitted a leave request.",
              actionUrl: "/approvals/1",
            },
            readAt: null,
            createdAt: "2026-12-20T03:00:00.000Z",
          },
          {
            id: "uuid-2",
            type: "App\\Notifications\\ApprovalCompletedNotification",
            data: {
              title: "Unsafe Link Test",
              message: "Should not render javascript link.",
              actionUrl: "javascript:alert(1)",
            },
            readAt: "2026-12-20T04:00:00.000Z",
            createdAt: "2026-12-20T03:30:00.000Z",
          },
        ],
        meta: {
          page: 1,
          pageSize: 20,
          total: 2,
          totalPages: 1,
          unreadCount: 1,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof notificationHooks.useNotifications>)

    const html = renderPanel()

    expect(html).toContain("Approval Required: Leave #1")
    expect(html).toContain('href="/approvals/1"')
    expect(html).toContain('data-unread="true"')
    expect(html).toContain("Unsafe Link Test")
    expect(html).not.toContain("javascript:")
  })
})
