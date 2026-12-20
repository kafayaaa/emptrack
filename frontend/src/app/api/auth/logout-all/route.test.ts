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

import { POST } from "./route"
import { AUTH_ACTIVITY_COOKIE_NAME, AUTH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookie"
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("/api/auth/logout-all", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("blocks cross-origin and unauthenticated calls", async () => {
    const csrfRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/logout-all", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    )
    expect(csrfRes.status).toBe(403)

    mockCookieGet.mockReturnValue(undefined)
    const unauthRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/logout-all", { method: "POST" }),
    )
    expect(unauthRes.status).toBe(401)
  })

  it("clears auth cookies on upstream success and surfaces upstream failure", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 500 }))
    const errRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/logout-all", { method: "POST" }),
    )
    expect(errRes.status).toBe(502)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Logged out from all devices successfully." }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/logout-all", { method: "POST" }),
    )
    expect(okRes.status).toBe(200)
    expect(okRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(okRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })
})
