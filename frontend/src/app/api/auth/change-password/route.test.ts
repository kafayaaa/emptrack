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
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("/api/auth/change-password", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("blocks cross-origin and invalid password payloads", async () => {
    const csrfRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({}),
      }),
    )
    expect(csrfRes.status).toBe(403)

    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: "OldPassword1!",
          newPassword: "weak",
          newPasswordConfirmation: "different",
        }),
      }),
    )
    expect(badRes.status).toBe(400)
  })

  it("proxies valid password change and returns revokedSessionsCount", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "Password updated successfully.",
          meta: { revokedSessionsCount: 3 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await POST(
      new NextRequest("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: "OldPassword1!",
          newPassword: "NewPassword2@",
          newPasswordConfirmation: "NewPassword2@",
        }),
      }),
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({
      success: true,
      message: "Password updated successfully.",
      revokedSessionsCount: 3,
    })
  })
})
