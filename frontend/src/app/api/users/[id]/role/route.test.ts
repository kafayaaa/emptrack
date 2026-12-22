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

import { PATCH } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

describe("/api/users/[id]/role", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("PATCH validates role and forwards update to Laravel", async () => {
    const badRes = await PATCH(
      new NextRequest("http://localhost:3000/api/users/5/role", {
        method: "PATCH",
        body: JSON.stringify({ role: "UnknownRole" }),
      }),
      { params: Promise.resolve({ id: "5" }) },
    )
    expect(badRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "5",
            name: "Dina Sari",
            email: "dina@emptrack.test",
            isActive: true,
            employeeId: null,
            roles: ["HR Staff"],
            permissions: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const okRes = await PATCH(
      new NextRequest("http://localhost:3000/api/users/5/role", {
        method: "PATCH",
        body: JSON.stringify({ role: "HR Staff" }),
      }),
      { params: Promise.resolve({ id: "5" }) },
    )
    expect(okRes.status).toBe(200)
    expect((await okRes.json()).roles).toEqual(["HR Staff"])
  })
})
