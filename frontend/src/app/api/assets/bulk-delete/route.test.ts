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

describe("POST /api/assets/bulk-delete (EMPTRACK-193)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak request tanpa autentikasi atau lintas origin", async () => {
    const csrfRes = await POST(
      new NextRequest("http://localhost:3000/api/assets/bulk-delete", {
        method: "POST",
        headers: { Origin: "https://evil.example" },
        body: JSON.stringify({ ids: ["1"] }),
      }),
    )
    expect(csrfRes.status).toBe(403)

    mockCookieGet.mockReturnValue(undefined)
    const unauthRes = await POST(
      new NextRequest("http://localhost:3000/api/assets/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["1"] }),
      }),
    )
    expect(unauthRes.status).toBe(401)
  })

  it("memvalidasi array ids dan meneruskan 409 conflict dari backend", async () => {
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/assets/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["not-numeric"] }),
      }),
    )
    expect(badRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "CONFLICT",
            message: "Cannot delete assigned assets. Return them before deleting.",
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      ),
    )

    const conflictRes = await POST(
      new NextRequest("http://localhost:3000/api/assets/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["10", "20"] }),
      }),
    )
    expect(conflictRes.status).toBe(409)
    expect((await conflictRes.json()).error.code).toBe("CONFLICT")
  })

  it("meneruskan 1 request atomik dengan ID integer ke Laravel dan mengembalikan deletedCount", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "2 assets deleted successfully.",
          deletedCount: 2,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await POST(
      new NextRequest("http://localhost:3000/api/assets/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["10", "20"] }),
      }),
    )

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.pathname).toBe("/api/v1/assets/bulk-delete")
    expect(init.method).toBe("POST")
    expect(JSON.parse(String(init.body))).toEqual({ ids: [10, 20] })
    expect(await res.json()).toEqual({
      success: true,
      message: "2 assets deleted successfully.",
      deletedCount: 2,
    })
  })
})
