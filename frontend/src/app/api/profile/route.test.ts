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

const upstreamPayload = {
  data: {
    id: "7",
    name: "Dina Sari",
    email: "dina@emptrack.test",
    isActive: true,
    employeeId: "42",
    roles: ["Employee"],
    permissions: ["dashboard.view"],
    employee: {
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Dina Sari",
      email: "dina@emptrack.test",
      phone: "081234567890",
      department: "Engineering",
      position: "Staff Engineer",
      project: null,
      status: "active",
      hireDate: "2024-01-10",
      isManager: false,
      manager: null,
      assignedAssets: [],
    },
  },
  meta: {
    expiresAt: "2026-12-21T00:00:00.000Z",
    idleTimeoutMinutes: 60,
  },
}

describe("/api/profile", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET returns 401 when unauthenticated", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await GET(new NextRequest("http://localhost:3000/api/profile"))
    expect(res.status).toBe(401)
  })

  it("GET proxies /api/v1/auth/me?include=profile and separates user & employee", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(upstreamPayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const res = await GET(new NextRequest("http://localhost:3000/api/profile"))
    expect(res.status).toBe(200)
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/v1/auth/me?include=profile")
    const body = await res.json()
    expect(body.user.name).toBe("Dina Sari")
    expect(body.user.employee).toBeUndefined()
    expect(body.employee.department).toBe("Engineering")
  })

  it("PATCH rejects cross-origin requests and invalid XSS names", async () => {
    const csrfRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({ name: "Valid Name" }),
      }),
    )
    expect(csrfRes.status).toBe(403)

    const xssRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: "<script>alert(1)</script>" }),
      }),
    )
    expect(xssRes.status).toBe(400)
  })

  it("PATCH forwards only sanitized name field to backend", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ...upstreamPayload,
          data: { ...upstreamPayload.data, name: "Dina Updated" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: "  Dina Updated  ", roles: ["Super Admin"] }),
      }),
    )
    expect(res.status).toBe(200)
    const sentBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))
    expect(sentBody).toEqual({ name: "Dina Updated" })
    const body = await res.json()
    expect(body.user.name).toBe("Dina Updated")
  })
})
