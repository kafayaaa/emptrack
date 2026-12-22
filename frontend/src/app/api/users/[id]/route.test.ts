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

import { GET, PATCH } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const sampleUser = {
  id: "5",
  name: "Dina Sari",
  email: "dina@emptrack.test",
  isActive: false,
  employeeId: null,
  employee: null,
  roles: ["Employee"],
  permissions: ["dashboard.view"],
}

describe("/api/users/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET rejects non-numeric ID with 400 and returns user on valid ID", async () => {
    const badRes = await GET(new NextRequest("http://localhost:3000/api/users/abc"), {
      params: Promise.resolve({ id: "abc" }),
    })
    expect(badRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleUser }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const okRes = await GET(new NextRequest("http://localhost:3000/api/users/5"), {
      params: Promise.resolve({ id: "5" }),
    })
    expect(okRes.status).toBe(200)
    expect((await okRes.json()).id).toBe("5")
  })

  it("PATCH forwards explicit null employeeId to unlink and omits it when absent", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => {
      return new Response(JSON.stringify({ data: sampleUser }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    })
    globalThis.fetch = fetchMock

    await PATCH(
      new NextRequest("http://localhost:3000/api/users/5", {
        method: "PATCH",
        body: JSON.stringify({ isActive: false, employeeId: null }),
      }),
      { params: Promise.resolve({ id: "5" }) },
    )
    const firstBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))
    expect(firstBody).toEqual({ isActive: false, employeeId: null })

    await PATCH(
      new NextRequest("http://localhost:3000/api/users/5", {
        method: "PATCH",
        body: JSON.stringify({ name: "Only Name" }),
      }),
      { params: Promise.resolve({ id: "5" }) },
    )
    const secondBody = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body))
    expect(secondBody).toEqual({ name: "Only Name" })
    expect("employeeId" in secondBody).toBe(false)
  })
})
