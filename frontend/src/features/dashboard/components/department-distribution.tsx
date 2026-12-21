"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { useFormatters } from "@/i18n"
import type { EmployeeDashboardMetrics } from "../types"

export interface DepartmentDistributionProps {
  metrics: EmployeeDashboardMetrics
}

export function DepartmentDistribution({ metrics }: DepartmentDistributionProps) {
  const t = useTranslations("dashboard.departmentDistribution")
  const { formatNumber } = useFormatters()

  const sortedDepartments = React.useMemo(() => {
    return [...metrics.departments].sort((a, b) => b.count - a.count)
  }, [metrics.departments])

  return (
    <Card data-testid="department-distribution" className="flex flex-col justify-between">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold text-foreground">{t("title")}</CardTitle>
        <CardDescription className="text-xs">{t("description")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {sortedDepartments.length === 0 ? (
          <div
            data-testid="department-distribution-empty"
            className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground"
          >
            {t("empty")}
          </div>
        ) : (
          sortedDepartments.map((dept) => (
            <Link
              key={dept.department}
              href={`/employees?department=${encodeURIComponent(dept.department)}`}
              data-testid={`department-row-${dept.department.toLowerCase().replace(/\s+/g, "-")}`}
              className="group -m-1 block space-y-1 rounded-md p-1 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-foreground transition-colors group-hover:text-primary">
                  {dept.department}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold text-foreground">{formatNumber(dept.count)}</span>
                  <span className="w-8 text-right text-[11px] text-muted-foreground">
                    {dept.percentage}%
                  </span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  style={{
                    width: `${Math.min(100, Math.max(dept.percentage, dept.count > 0 ? 2 : 0))}%`,
                  }}
                  className="h-full rounded-full bg-blue-500 transition-all duration-300 motion-reduce:transition-none"
                />
              </div>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  )
}
