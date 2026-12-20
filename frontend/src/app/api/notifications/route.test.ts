import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const mockCookieGet = vi.fn()

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mockCookieGet,
  }),
}))

vi.mock("@/env.server", () => ({
  serverEnv: {
    BACKEND_URL: "http://localhost:8000",
  },
}))

import { GET } from "./route"
import { PATCH as readAll } from "./read-all/route"
import { PATCH as readOne } from "./[id]/read/route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const sampleNotification = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  type: "App\\Notifications\\ApprovalRequestedNotification",
  data: {
    eventType: "approval_requested",
    title: "Approval Required",
    message: "Please review request #1",
    actionUrl: "/approvals/1",
  },
  readAt: null,
  createdAt: "2026-12-20T03:00:00.000Z",
}

describe("/api/notifications routes", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET forwards pagination and unreadOnly flag", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [sampleNotification],
          meta: { page: 1, pageSize: 10, total: 1, totalPages: 1, unreadCount: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest("http://localhost:3000/api/notifications?page=1&pageSize=10&unreadOnly=true"),
    )
    expect(res.status).toBe(200)
    const calledUrl = String(fetchMock.mock.calls[0]?.[0])
    expect(calledUrl).toContain("unreadOnly=true")
    expect(calledUrl).toContain("pageSize=10")
  })

  it("PATCH [id]/read rejects invalid UUID and marks valid UUID as read", async () => {
    const badRes = await readOne(
      new NextRequest("http://localhost:3000/api/notifications/not-a-uuid/read", {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
    )
    expect(badRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { ...sampleNotification, readAt: "2026-12-20T04:00:00.000Z" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    const okRes = await readOne(
      new NextRequest(`http://localhost:3000/api/notifications/${sampleNotification.id}/read`, {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: sampleNotification.id }) },
    )
    expect(okRes.status).toBe(200)
    const body = await okRes.json()
    expect(body.data.readAt).toBe("2026-12-20T04:00:00.000Z")
  })

  it("PATCH read-all marks all notifications as read", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "All notifications marked as read.",
          meta: { updatedCount: 2, unreadCount: 0 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    const res = await readAll(
      new NextRequest("http://localhost:3000/api/notifications/read-all", { method: "PATCH" }),
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.meta.unreadCount).toBe(0)
  })
})
