"use client"

import * as React from "react"
import { Users, Laptop, Activity, Coins } from "lucide-react"
import { useTranslations } from "next-intl"
import { useFormatters } from "@/i18n"
import { DashboardStatCard } from "./dashboard-stat-card"
import type { DashboardSummary } from "../types"
import { Badge } from "@/components/ui/badge"

export interface DashboardStatsGridProps {
  summary: DashboardSummary
  isEmployeeSelfScoped?: boolean
  employeeId?: string | null
  canViewEmployees?: boolean
  canViewAssets?: boolean
}

export function DashboardStatsGrid({
  summary,
  isEmployeeSelfScoped = false,
  employeeId = null,
  canViewEmployees = true,
  canViewAssets = true,
}: DashboardStatsGridProps) {
  const t = useTranslations("dashboard.stats")
  const { formatNumber, formatCurrency } = useFormatters()
  const { employees, assets } = summary

  if (isEmployeeSelfScoped) {
    return (
      <div data-testid="dashboard-stats-grid" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {canViewEmployees && (
          <DashboardStatCard
            title={t("myProfile")}
            value={employees.total > 0 ? t("connected") : t("notConnected")}
            description={
              employees.total > 0
                ? t("myProfileConnectedDesc", { count: formatNumber(employees.active) })
                : t("myProfileUnlinkedDesc")
            }
            icon={Users}
            iconBgClass="bg-blue-500/10 dark:bg-blue-500/20"
            iconColorClass="text-blue-600 dark:text-blue-400"
            href={employeeId ? `/employees/${employeeId}` : undefined}
            viewDetailLabel={t("viewDetail")}
            data-testid="stat-card-my-profile"
          />
        )}

        {canViewAssets && (
          <DashboardStatCard
            title={t("myAssets")}
            value={formatNumber(assets.total)}
            description={t("myAssetsDesc", { count: formatNumber(assets.assigned) })}
            icon={Laptop}
            iconBgClass="bg-indigo-500/10 dark:bg-indigo-500/20"
            iconColorClass="text-indigo-600 dark:text-indigo-400"
            href="/assets"
            viewDetailLabel={t("viewDetail")}
            data-testid="stat-card-my-assets"
          />
        )}
      </div>
    )
  }

  return (
    <div
      data-testid="dashboard-stats-grid"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* 1. Total Employees */}
      {canViewEmployees && (
        <DashboardStatCard
          title={t("totalEmployees")}
          value={formatNumber(employees.total)}
          description={t("totalEmployeesDesc", {
            active: formatNumber(employees.active),
            other: formatNumber(employees.onLeave + employees.inactive),
          })}
          icon={Users}
          iconBgClass="bg-blue-500/10 dark:bg-blue-500/20"
          iconColorClass="text-blue-600 dark:text-blue-400"
          href="/employees"
          viewDetailLabel={t("viewDetail")}
          badge={
            <Badge variant="outline" className="text-[10px] text-blue-600 dark:text-blue-400">
              {employees.total > 0
                ? t("activePercent", {
                    percent: Math.round((employees.active / employees.total) * 100),
                  })
                : "0%"}
            </Badge>
          }
          data-testid="stat-card-total-employees"
        />
      )}

      {/* 2. Total Assets */}
      {canViewAssets && (
        <DashboardStatCard
          title={t("totalAssets")}
          value={formatNumber(assets.total)}
          description={t("totalAssetsDesc", {
            available: formatNumber(assets.available),
            assigned: formatNumber(assets.assigned),
          })}
          icon={Laptop}
          iconBgClass="bg-indigo-500/10 dark:bg-indigo-500/20"
          iconColorClass="text-indigo-600 dark:text-indigo-400"
          href="/assets"
          viewDetailLabel={t("viewDetail")}
          badge={
            <Badge variant="outline" className="text-[10px] text-indigo-600 dark:text-indigo-400">
              {assets.total > 0
                ? t("readyPercent", {
                    percent: Math.round((assets.available / assets.total) * 100),
                  })
                : "0%"}
            </Badge>
          }
          data-testid="stat-card-total-assets"
        />
      )}

      {/* 3. Asset Allocation Rate */}
      {canViewAssets && (
        <DashboardStatCard
          title={t("allocationRate")}
          value={`${assets.allocationRate}%`}
          description={t("allocationRateDesc", {
            assigned: formatNumber(assets.assigned),
            total: formatNumber(assets.total),
          })}
          icon={Activity}
          iconBgClass="bg-emerald-500/10 dark:bg-emerald-500/20"
          iconColorClass="text-emerald-600 dark:text-emerald-400"
          badge={
            <Badge
              variant="outline"
              className={
                assets.allocationRate >= 70
                  ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "border-amber-500/30 text-amber-600 dark:text-amber-400"
              }
            >
              {assets.allocationRate >= 70 ? t("optimal") : t("normal")}
            </Badge>
          }
          data-testid="stat-card-allocation-rate"
        />
      )}

      {/* 4. Estimated Valuation */}
      {canViewAssets && (
        <DashboardStatCard
          title={t("totalValuation")}
          value={formatCurrency(assets.totalValue)}
          valueClassName="text-lg sm:text-xl xl:text-2xl break-words"
          description={t("totalValuationDesc")}
          icon={Coins}
          iconBgClass="bg-amber-500/10 dark:bg-amber-500/20"
          iconColorClass="text-amber-600 dark:text-amber-400"
          data-testid="stat-card-total-valuation"
        />
      )}
    </div>
  )
}
