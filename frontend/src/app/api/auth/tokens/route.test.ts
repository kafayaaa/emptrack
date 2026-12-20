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
import { DELETE } from "./[tokenId]/route"
import { AUTH_ACTIVITY_COOKIE_NAME, AUTH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookie"
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("/api/auth/tokens & /api/auth/tokens/[tokenId]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET lists active tokens", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: "12",
              name: "auth-token",
              isCurrent: true,
              abilities: ["*"],
              lastUsedAt: "2026-12-20T03:00:00.000Z",
              expiresAt: "2026-12-21T03:00:00.000Z",
              createdAt: "2026-12-20T02:00:00.000Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await GET(new NextRequest("http://localhost:3000/api/auth/tokens"))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].isCurrent).toBe(true)
  })

  it("DELETE validates numeric tokenId and clears cookies only when revoking current session", async () => {
    const invalidRes = await DELETE(
      new NextRequest("http://localhost:3000/api/auth/tokens/abc", { method: "DELETE" }),
      { params: Promise.resolve({ tokenId: "abc" }) },
    )
    expect(invalidRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "Session revoked successfully.",
          meta: { revokedTokenId: "15", revokedCurrent: false },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    const otherRes = await DELETE(
      new NextRequest("http://localhost:3000/api/auth/tokens/15", { method: "DELETE" }),
      { params: Promise.resolve({ tokenId: "15" }) },
    )
    expect(otherRes.status).toBe(200)
    expect(otherRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)).toBeUndefined()

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "Session revoked successfully.",
          meta: { revokedTokenId: "12", revokedCurrent: true },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    const currentRes = await DELETE(
      new NextRequest("http://localhost:3000/api/auth/tokens/12", { method: "DELETE" }),
      { params: Promise.resolve({ tokenId: "12" }) },
    )
    expect(currentRes.status).toBe(200)
    expect(currentRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(currentRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })
})
