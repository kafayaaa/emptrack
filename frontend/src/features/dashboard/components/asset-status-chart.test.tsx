import React from "react"
import { describe, it, expect } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AssetStatusChart } from "./asset-status-chart"
import type { AssetDashboardMetrics } from "../types"

describe("AssetStatusChart component (EMPTRACK-94)", () => {
  const dummyMetrics: AssetDashboardMetrics = {
    total: 100,
    assigned: 60,
    available: 25,
    maintenance: 10,
    retired: 5,
    allocationRate: 60,
    totalValue: 500000000,
    categories: [],
  }

  it("merender visual progress bar dan grid segmen status", () => {
    const html = renderWithIntl(<AssetStatusChart metrics={dummyMetrics} />)

    expect(html).toContain('data-testid="asset-status-chart"')
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-valuenow="60"')

    // Status segments
    expect(html).toContain('data-testid="status-segment-assigned"')
    expect(html).toContain("Ditugaskan")
    expect(html).toContain("60")

    expect(html).toContain('data-testid="status-segment-available"')
    expect(html).toContain("Tersedia")
    expect(html).toContain("25")

    expect(html).toContain('data-testid="status-segment-maintenance"')
    expect(html).toContain("Perawatan / Servis")
    expect(html).toContain("10")

    expect(html).toContain('data-testid="status-segment-retired"')
    expect(html).toContain("Afkir / Pensiun")
    expect(html).toContain("5")

    // Filter links
    expect(html).toContain('href="/assets?status=assigned"')
    expect(html).toContain('href="/assets?status=available"')
  })

  it("menormalkan total lebar segmen agar tidak melebihi 100%", () => {
    const skewedMetrics: AssetDashboardMetrics = {
      total: 100,
      assigned: 97,
      available: 1,
      maintenance: 1,
      retired: 1,
      allocationRate: 97,
      totalValue: 1000000,
      categories: [],
    }

    const html = renderWithIntl(<AssetStatusChart metrics={skewedMetrics} />)
    const widths = [...html.matchAll(/style="width:([\d.]+)%"/g)].map((m) => Number(m[1]))
    const totalWidth = widths.reduce((sum, w) => sum + w, 0)

    expect(widths.length).toBe(4)
    expect(totalWidth).toBeLessThanOrEqual(100)
  })

  it("menampilkan empty state saat total aset 0", () => {
    const emptyMetrics: AssetDashboardMetrics = {
      total: 0,
      assigned: 0,
      available: 0,
      maintenance: 0,
      retired: 0,
      allocationRate: 0,
      totalValue: 0,
      categories: [],
    }

    const html = renderWithIntl(<AssetStatusChart metrics={emptyMetrics} />)
    expect(html).toContain('data-testid="asset-status-chart-empty"')
    expect(html).toContain("Belum ada data status aset yang tercatat.")
  })
})
