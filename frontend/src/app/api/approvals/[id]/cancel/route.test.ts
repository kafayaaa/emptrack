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

describe("POST /api/approvals/[id]/cancel", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("meneruskan cancel ke Laravel dan mengembalikan status cancelled", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "12",
            requesterEmployeeId: "42",
            requestType: "leave",
            targetId: null,
            status: "cancelled",
            currentStepOrder: 1,
            canAct: false,
            canCancel: false,
            canReassign: false,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals/12/cancel", {
        method: "POST",
        body: JSON.stringify({ reason: "Berubah rencana" }),
      }),
      { params: Promise.resolve({ id: "12" }) },
    )

    expect(res.status).toBe(200)
    expect((await res.json()).status).toBe("cancelled")
  })
})
