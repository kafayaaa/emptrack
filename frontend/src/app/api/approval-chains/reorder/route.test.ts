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

import { PATCH, POST } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("/api/approval-chains/reorder", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak orderedIds yang mengandung duplikat", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approval-chains/reorder", {
        method: "POST",
        body: JSON.stringify({ requestType: "leave", orderedIds: [1, 1] }),
      }),
    )
    expect(res.status).toBe(400)
  })

  it("POST dan PATCH meneruskan urutan baru ke Laravel", async () => {
    const reordered = [
      {
        id: "2",
        name: "HR",
        requestType: "leave",
        stepOrder: 1,
        requiredPositionLevel: null,
        requiredRole: "HR Staff",
        isActive: true,
      },
      {
        id: "1",
        name: "Manager",
        requestType: "leave",
        stepOrder: 2,
        requiredPositionLevel: 3,
        requiredRole: "Manager",
        isActive: true,
      },
    ]

    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: reordered }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )

    const postRes = await POST(
      new NextRequest("http://localhost:3000/api/approval-chains/reorder", {
        method: "POST",
        body: JSON.stringify({ requestType: "leave", orderedIds: [2, 1] }),
      }),
    )
    expect(postRes.status).toBe(200)
    expect((await postRes.json()).data[0].id).toBe("2")

    const patchRes = await PATCH(
      new NextRequest("http://localhost:3000/api/approval-chains/reorder", {
        method: "PATCH",
        body: JSON.stringify({ requestType: "leave", orderedIds: [2, 1] }),
      }),
    )
    expect(patchRes.status).toBe(200)
  })
})
