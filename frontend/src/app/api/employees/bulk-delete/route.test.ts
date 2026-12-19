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

describe("POST /api/employees/bulk-delete (EMPTRACK-193)", () => {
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
      new NextRequest("http://localhost:3000/api/employees/bulk-delete", {
        method: "POST",
        headers: { Origin: "https://evil.example" },
        body: JSON.stringify({ ids: ["1"] }),
      }),
    )
    expect(csrfRes.status).toBe(403)

    mockCookieGet.mockReturnValue(undefined)
    const unauthRes = await POST(
      new NextRequest("http://localhost:3000/api/employees/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["1"] }),
      }),
    )
    expect(unauthRes.status).toBe(401)
  })

  it("memvalidasi array ids (kosong, non-numerik, duplikat, >100)", async () => {
    for (const payload of [
      { ids: [] },
      { ids: ["abc"] },
      { ids: ["1", "1"] },
      { ids: Array.from({ length: 101 }, (_, i) => String(i + 1)) },
    ]) {
      const res = await POST(
        new NextRequest("http://localhost:3000/api/employees/bulk-delete", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      )
      expect(res.status).toBe(400)
      expect((await res.json()).error.code).toBe("INVALID_BODY")
    }
  })

  it("meneruskan 1 request atomik dengan ID integer ke Laravel dan mengembalikan deletedCount", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "2 employees deleted successfully.",
          deletedCount: 2,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await POST(
      new NextRequest("http://localhost:3000/api/employees/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: ["1", "2"] }),
      }),
    )

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.pathname).toBe("/api/v1/employees/bulk-delete")
    expect(init.method).toBe("POST")
    expect(JSON.parse(String(init.body))).toEqual({ ids: [1, 2] })
    expect(await res.json()).toEqual({
      success: true,
      message: "2 employees deleted successfully.",
      deletedCount: 2,
    })
  })
})
