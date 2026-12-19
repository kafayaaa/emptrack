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

describe("POST /api/approvals/[id]/reassign", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak approverEmployeeId tidak valid (400 INVALID_BODY)", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals/12/reassign", {
        method: "POST",
        body: JSON.stringify({ approverEmployeeId: "abc" }),
      }),
      { params: Promise.resolve({ id: "12" }) },
    )
    expect(res.status).toBe(400)
  })

  it("meneruskan payload reassign valid ke Laravel", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "12",
            requesterEmployeeId: "42",
            requestType: "leave",
            targetId: null,
            status: "pending",
            currentStepOrder: 1,
            canAct: false,
            canCancel: true,
            canReassign: true,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals/12/reassign", {
        method: "POST",
        body: JSON.stringify({
          approverEmployeeId: "99",
          stepOrder: 1,
          reason: "Approver utama cuti",
        }),
      }),
      { params: Promise.resolve({ id: "12" }) },
    )

    expect(res.status).toBe(200)
    const callInit = vi.mocked(globalThis.fetch).mock.calls[0]?.[1]
    expect(JSON.parse(String(callInit?.body))).toEqual({
      approverEmployeeId: 99,
      stepOrder: 1,
      reason: "Approver utama cuti",
    })
  })
})
