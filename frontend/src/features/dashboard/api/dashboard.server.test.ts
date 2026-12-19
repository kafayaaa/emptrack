import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const mockCookieGet = vi.fn()

vi.mock("server-only", () => ({}))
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

import { getDashboardSummaryServer } from "./dashboard.server"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

describe("getDashboardSummaryServer (EMPTRACK-180 & EMPTRACK-188)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengambil ringkasan metrik dashboard dari Laravel GET /api/v1/dashboard/summary dengan cache no-store", async () => {
    const laravelSummary = {
      employees: {
        total: 100,
        active: 85,
        onLeave: 10,
        inactive: 5,
        departments: [{ department: "Engineering", count: 50, percentage: 50 }],
      },
      assets: {
        total: 200,
        assigned: 150,
        available: 30,
        maintenance: 15,
        retired: 5,
        allocationRate: 75,
        totalValue: 3000000000,
        categories: [{ category: "Laptop", count: 120, percentage: 60 }],
      },
      recentAssets: [
        {
          id: "1",
          assetTag: "AST-00001",
          name: "MacBook Pro",
          category: "Laptop",
          status: "assigned",
          purchaseDate: "2024-01-01",
          purchaseCost: 25000000,
        },
      ],
    }

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: laravelSummary }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const result = await getDashboardSummaryServer()
    expect(result).toEqual(laravelSummary)

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(calledUrl.toString()).toBe("http://localhost:8000/api/v1/dashboard/summary")
    expect(calledInit.cache).toBe("no-store")
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-sanctum-token",
    )
  })

  it("melempar ServerAuthError jika token tidak ada atau Laravel mengembalikan 401", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    await expect(getDashboardSummaryServer()).rejects.toBeInstanceOf(ServerAuthError)
    expect(fetchMock).not.toHaveBeenCalled()

    mockCookieGet.mockReturnValue({ value: "idle-token" })
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "UNAUTHENTICATED",
            message: "Session expired due to inactivity.",
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    )

    await expect(getDashboardSummaryServer()).rejects.toMatchObject({
      name: "ServerAuthError",
      reason: "idle",
    })
  })

  it("melempar ServerUpstreamError saat terjadi 5xx, timeout, format invalid, atau kegagalan koneksi", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Server Error", { status: 500 }))
    await expect(getDashboardSummaryServer()).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 502,
    })

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { invalid: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    await expect(getDashboardSummaryServer()).rejects.toMatchObject({
      name: "ServerUpstreamError",
      code: "UPSTREAM_INVALID",
    })

    globalThis.fetch = vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError"))
    await expect(getDashboardSummaryServer()).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 504,
      code: "UPSTREAM_TIMEOUT",
    })

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Connection refused"))
    await expect(getDashboardSummaryServer()).rejects.toBeInstanceOf(ServerUpstreamError)
  })
})
