import "server-only"
import { getServerAuthToken } from "@/lib/auth-server"
import { fetchLaravelBackend } from "@/lib/bff-proxy"
import {
  ASSET_CATEGORIES,
  EMPLOYEE_DEPARTMENTS,
  laravelDashboardSummarySchema,
  type DashboardSummary,
} from "../schema/dashboard.schema"

export function emptyDashboardSummary(): DashboardSummary {
  return {
    employees: {
      total: 0,
      active: 0,
      onLeave: 0,
      inactive: 0,
      departments: EMPLOYEE_DEPARTMENTS.map((department) => ({
        department,
        count: 0,
        percentage: 0,
      })),
    },
    assets: {
      total: 0,
      assigned: 0,
      available: 0,
      maintenance: 0,
      retired: 0,
      allocationRate: 0,
      totalValue: 0,
      categories: ASSET_CATEGORIES.map((category) => ({
        category,
        count: 0,
        percentage: 0,
      })),
    },
    recentAssets: [],
  }
}

/**
 * Server-only fetcher untuk mengambil ringkasan metrik dashboard dari Laravel API v1 (EMPTRACK-180).
 */
export async function getDashboardSummaryServer(tokenOverride?: string): Promise<DashboardSummary> {
  const token = tokenOverride ?? (await getServerAuthToken())
  if (!token) {
    return emptyDashboardSummary()
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/dashboard/summary", {
      token,
      revalidate: 60,
    })

    if (!res.ok) {
      return emptyDashboardSummary()
    }

    const parsed = laravelDashboardSummarySchema.safeParse(await res.json())
    return parsed.success ? parsed.data.data : emptyDashboardSummary()
  } catch {
    return emptyDashboardSummary()
  }
}
