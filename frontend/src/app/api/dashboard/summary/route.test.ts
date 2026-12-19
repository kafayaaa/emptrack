import { describe, it, expect, vi, beforeEach } from "vitest"
import * as serverModule from "@/features/dashboard/api/dashboard.server"
import type { DashboardSummary } from "@/features/dashboard/types"
import { AUTH_CACHE_CONTROL_HEADER, AUTH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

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

describe("GET /api/dashboard/summary (EMPTRACK-180)", () => {
  const dummySummary: DashboardSummary = {
    employees: {
      total: 50,
      active: 45,
      onLeave: 3,
      inactive: 2,
      departments: [{ department: "Engineering", count: 25, percentage: 50 }],
    },
    assets: {
      total: 100,
      assigned: 80,
      available: 15,
      maintenance: 3,
      retired: 2,
      allocationRate: 80,
      totalValue: 2000000000,
      categories: [{ category: "Laptop", count: 60, percentage: 60 }],
    },
    recentAssets: [],
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  it("mengembalikan 401 UNAUTHENTICATED jika cookie token tidak tersedia", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const response = await GET()
    expect(response.status).toBe(401)
  })

  it("mengembalikan response 200 dengan summary data dan header Cache-Control no-store", async () => {
    const spy = vi.spyOn(serverModule, "getDashboardSummaryServer").mockResolvedValue(dummySummary)

    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe(AUTH_CACHE_CONTROL_HEADER)
    expect(spy).toHaveBeenCalledWith("test-sanctum-token")

    const json = await response.json()
    expect(json.employees.total).toBe(50)
    expect(json.assets.total).toBe(100)
  })

  it("mengembalikan 401 dan membersihkan cookie jika getDashboardSummaryServer melempar ServerAuthError", async () => {
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockRejectedValue(
      new ServerAuthError("idle", "Session expired due to inactivity."),
    )

    const response = await GET()
    expect(response.status).toBe(401)
    expect(response.headers.get("Cache-Control")).toBe(AUTH_CACHE_CONTROL_HEADER)
    expect(response.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("meneruskan status 502/504 untuk ServerUpstreamError dengan Cache-Control no-store", async () => {
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockRejectedValue(
      new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons."),
    )

    const response = await GET()
    expect(response.status).toBe(504)
    expect(response.headers.get("Cache-Control")).toBe(AUTH_CACHE_CONTROL_HEADER)
    expect((await response.json()).error.code).toBe("UPSTREAM_TIMEOUT")
  })

  it("mengembalikan status 500 jika getDashboardSummaryServer melempar error", async () => {
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockRejectedValue(
      new Error("Database failure"),
    )

    const response = await GET()
    expect(response.status).toBe(500)
    expect(response.headers.get("Cache-Control")).toBe(AUTH_CACHE_CONTROL_HEADER)

    const json = await response.json()
    expect(json.error.code).toBe("DASHBOARD_ERROR")
  })
})
