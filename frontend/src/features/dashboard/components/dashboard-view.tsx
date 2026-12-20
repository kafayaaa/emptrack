"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { AlertCircle, RefreshCw } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Can, PERMISSIONS, useAuth } from "@/features/auth"
import { useDashboardSummary } from "../hooks"
import { DashboardStatsGrid } from "./dashboard-stats-grid"
import { AssetStatusChart } from "./asset-status-chart"
import { CategoryDistribution } from "./category-distribution"
import { DepartmentDistribution } from "./department-distribution"
import { RecentAssetsCard } from "./recent-assets-card"
import { DashboardSkeleton } from "./dashboard-skeleton"
import type { DashboardSummary } from "../types"

const EmployeeCreateDialog = dynamic(() =>
  import("@/features/employees/components/employee-create-dialog").then(
    (m) => m.EmployeeCreateDialog,
  ),
)

const AssetCreateDialog = dynamic(() =>
  import("@/features/assets/components/asset-create-dialog").then((m) => m.AssetCreateDialog),
)

export interface DashboardViewProps {
  initialData?: DashboardSummary
}

export function DashboardView({ initialData }: DashboardViewProps) {
  const t = useTranslations("dashboard")
  const tCommon = useTranslations("common")
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const {
    data: summary,
    isLoading,
    isError,
    refetch,
  } = useDashboardSummary({
    initialData,
  })

  if (isLoading && !summary) {
    return <DashboardSkeleton />
  }

  // Jika data tidak dapat dimuat dan tidak ada initialData
  if (!summary || isError) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div
          data-testid="dashboard-error-state"
          role="alert"
          aria-live="assertive"
          className="flex flex-col items-center justify-center gap-3.5 rounded-xl border border-destructive/20 bg-card p-8 text-center shadow-2xs"
        >
          <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
            <AlertCircle className="size-7 stroke-[1.75]" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t("error.title")}
            </h2>
            <p className="max-w-md text-xs text-muted-foreground">{t("error.description")}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="mt-2 gap-2"
          >
            <RefreshCw className="size-3.5" />
            <span>{tCommon("retry")}</span>
          </Button>
        </div>
      </div>
    )
  }

  const canViewEmployees = hasPermission(PERMISSIONS.employeesView)
  const canViewAssets = hasPermission(PERMISSIONS.assetsView)

  return (
    <div data-testid="dashboard-view" className="flex flex-col gap-6">
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">
            {isEmployeeSelfScoped ? t("employeeSubtitle") : t("subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Can permission={PERMISSIONS.employeesCreate}>
            <EmployeeCreateDialog />
          </Can>
          <Can permission={PERMISSIONS.assetsCreate}>
            <AssetCreateDialog />
          </Can>
        </div>
      </div>

      {/* Primary KPI Stats Grid */}
      <DashboardStatsGrid
        summary={summary}
        isEmployeeSelfScoped={isEmployeeSelfScoped}
        employeeId={user.employeeId}
        canViewEmployees={canViewEmployees}
        canViewAssets={canViewAssets}
      />

      {/* Row 2: Visual Distribution of Assets */}
      {canViewAssets && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AssetStatusChart metrics={summary.assets} />
          <CategoryDistribution metrics={summary.assets} />
        </div>
      )}

      {/* Row 3: Organizational Distribution & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {canViewEmployees && <DepartmentDistribution metrics={summary.employees} />}
        {canViewAssets && (
          <RecentAssetsCard
            assets={summary.recentAssets}
            title={isEmployeeSelfScoped ? t("recentAssets.myTitle") : undefined}
            description={isEmployeeSelfScoped ? t("recentAssets.myDescription") : undefined}
            viewAllLabel={isEmployeeSelfScoped ? t("recentAssets.myViewAll") : undefined}
            emptyTitle={isEmployeeSelfScoped ? t("recentAssets.myEmptyTitle") : undefined}
            emptyDescription={
              isEmployeeSelfScoped ? t("recentAssets.myEmptyDescription") : undefined
            }
          />
        )}
      </div>
    </div>
  )
}
