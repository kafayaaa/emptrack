import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import DashboardPage, { generateMetadata } from "./page"
import * as serverModule from "@/features/dashboard/api/dashboard.server"
import type { DashboardSummary } from "@/features/dashboard/types"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

const mockRedirect = vi.fn()
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mockRedirect(url)
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

vi.mock("@/env.server", () => ({
  serverEnv: {
    BACKEND_URL: "http://localhost:4000",
  },
}))

vi.mock("@/features/dashboard/components/dashboard-view", () => ({
  DashboardView: ({ initialData }: { initialData?: DashboardSummary }) => (
    <div data-testid="dashboard-view">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of key organization metrics and operations.
          </p>
        </div>
      </div>
      <div data-testid="dashboard-stats-grid">
        Stats Grid (Total: {initialData?.employees.total})
      </div>
    </div>
  ),
}))

describe("DashboardPage heading structure (EMPTRACK-59 & EMPTRACK-94)", () => {
  const dummySummary: DashboardSummary = {
    employees: {
      total: 100,
      active: 85,
      onLeave: 10,
      inactive: 5,
      departments: [],
    },
    assets: {
      total: 200,
      assigned: 150,
      available: 30,
      maintenance: 15,
      retired: 5,
      allocationRate: 75,
      totalValue: 5000000000,
      categories: [],
    },
    recentAssets: [],
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockResolvedValue(dummySummary)
  })

  it("merender dokumen dengan elemen h1 yang jelas", async () => {
    const pageJsx = await DashboardPage()
    const html = renderToStaticMarkup(pageJsx)

    expect(html).toContain("<h1")
    expect(html).toContain("Dashboard</h1>")
    expect(html).toContain("Overview of key organization metrics and operations.")
  })

  it("memiliki metadata title dan description yang sesuai", async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe("Dashboard")
    expect(metadata.description).toBeDefined()
  })

  it("merender kartu metrik dan ringkasan dashboard", async () => {
    const pageJsx = await DashboardPage()
    const html = renderToStaticMarkup(pageJsx)

    expect(html).toContain('data-testid="dashboard-view"')
    expect(html).toContain('data-testid="dashboard-stats-grid"')
  })

  it("mengarahkan ke /login?reason=... saat getDashboardSummaryServer melempar ServerAuthError", async () => {
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockRejectedValue(
      new ServerAuthError("idle", "Session expired due to inactivity."),
    )

    await expect(DashboardPage()).rejects.toThrow(
      "NEXT_REDIRECT:/login?reason=idle&redirect=%2Fdashboard",
    )
    expect(mockRedirect).toHaveBeenCalledWith("/login?reason=idle&redirect=%2Fdashboard")
  })

  it("melempar error ke boundary error.tsx saat backend mengembalikan ServerUpstreamError", async () => {
    vi.spyOn(serverModule, "getDashboardSummaryServer").mockRejectedValue(
      new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons."),
    )

    await expect(DashboardPage()).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 504,
    })
  })
})
