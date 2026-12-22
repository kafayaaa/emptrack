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

import { GET, POST } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const sampleUser = {
  id: "5",
  name: "Dina Sari",
  email: "dina@emptrack.test",
  isActive: true,
  employeeId: "42",
  employee: { id: "42", employeeNumber: "EMP-00042", fullName: "Dina Sari" },
  roles: ["Employee"],
  permissions: ["dashboard.view"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}

describe("/api/users", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET forwards pageSize, search, role, and isActive filters with standardized meta", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [sampleUser],
          meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest("http://localhost:3000/api/users?search=Dina&role=Employee&isActive=true"),
    )
    expect(res.status).toBe(200)
    const calledUrl = String(fetchMock.mock.calls[0]?.[0])
    expect(calledUrl).toContain("pageSize=20")
    expect(calledUrl).toContain("search=Dina")
    expect(calledUrl).toContain("role=Employee")
    expect(calledUrl).toContain("isActive=1")
    const body = await res.json()
    expect(body.data[0].employee).toEqual({
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Dina Sari",
    })
  })

  it("POST rejects weak passwords and forwards valid user creation with numeric employeeId", async () => {
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/users", {
        method: "POST",
        body: JSON.stringify({
          name: "Weak",
          email: "weak@emptrack.test",
          password: "weak",
          role: "Employee",
        }),
      }),
    )
    expect(badRes.status).toBe(400)

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleUser }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/users", {
        method: "POST",
        body: JSON.stringify({
          name: "Dina Sari",
          email: "DINA@emptrack.test",
          password: "StrongPassword1!",
          role: "Employee",
          isActive: true,
          employeeId: "42",
        }),
      }),
    )
    expect(okRes.status).toBe(201)
    const sentBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))
    expect(sentBody.employeeId).toBe(42)
    expect(sentBody.email).toBe("dina@emptrack.test")
  })
})
