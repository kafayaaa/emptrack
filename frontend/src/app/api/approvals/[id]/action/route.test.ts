import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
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

import { POST } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("POST /api/approvals/[id]/action", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak reject tanpa catatan (400 INVALID_BODY)", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals/12/action", {
        method: "POST",
        body: JSON.stringify({ action: "reject", comments: "   " }),
      }),
      { params: Promise.resolve({ id: "12" }) },
    )
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error.code).toBe("INVALID_BODY")
    expect(json.error.details.comments).toBeDefined()
  })

  it("meneruskan approve ke Laravel dan mengembalikan status terbaru", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "12",
            requesterEmployeeId: "42",
            requestType: "asset_assignment",
            targetId: "101",
            status: "approved",
            currentStepOrder: 2,
            canAct: false,
            canCancel: false,
            canReassign: false,
            steps: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals/12/action", {
        method: "POST",
        body: JSON.stringify({ action: "approve", comments: "Disetujui" }),
      }),
      { params: Promise.resolve({ id: "12" }) },
    )

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.status).toBe("approved")
    expect(body.canAct).toBe(false)
  })
})
