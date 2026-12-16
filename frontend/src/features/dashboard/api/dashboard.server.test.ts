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

describe("getDashboardSummaryServer (EMPTRACK-180)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengambil ringkasan metrik dashboard dari Laravel GET /api/v1/dashboard/summary", async () => {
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
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-sanctum-token",
    )
  })

  it("mengembalikan nilai default yang aman jika token tidak ada atau terjadi kegagalan koneksi", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    const unauthenticatedResult = await getDashboardSummaryServer()
    expect(unauthenticatedResult.employees.total).toBe(0)
    expect(fetchMock).not.toHaveBeenCalled()

    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Connection refused"))

    const errorResult = await getDashboardSummaryServer()
    expect(errorResult.employees.total).toBe(0)
    expect(errorResult.assets.total).toBe(0)
    expect(errorResult.recentAssets).toEqual([])
  })
})
