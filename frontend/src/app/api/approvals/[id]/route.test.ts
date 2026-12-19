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

import { GET } from "./route"

describe("GET /api/approvals/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak ID tidak valid dengan 400 INVALID_ID", async () => {
    const res = await GET(new NextRequest("http://localhost:3000/api/approvals/bad"), {
      params: Promise.resolve({ id: "../etc" }),
    })
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe("INVALID_ID")
  })

  it("mengembalikan detail approval dari Laravel", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "12",
            requesterEmployeeId: "42",
            requestType: "leave",
            targetId: null,
            status: "in_progress",
            currentStepOrder: 2,
            canAct: true,
            canCancel: false,
            canReassign: false,
            steps: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await GET(new NextRequest("http://localhost:3000/api/approvals/12"), {
      params: Promise.resolve({ id: "12" }),
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.id).toBe("12")
    expect(body.canAct).toBe(true)
  })
})
