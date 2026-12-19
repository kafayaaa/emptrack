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

describe("GET /api/approvals/counts", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan counter antrean approval untuk sidebar & tab", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            pendingMyApproval: 3,
            myRequestsPending: 1,
            allPending: 7,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await GET(new NextRequest("http://localhost:3000/api/approvals/counts"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      pendingMyApproval: 3,
      myRequestsPending: 1,
      allPending: 7,
    })
  })

  it("mengembalikan 401 saat belum login", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await GET(new NextRequest("http://localhost:3000/api/approvals/counts"))
    expect(res.status).toBe(401)
  })
})
