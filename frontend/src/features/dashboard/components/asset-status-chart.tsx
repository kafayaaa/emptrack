"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useFormatters } from "@/i18n"
import type { AssetDashboardMetrics } from "../types"

export interface AssetStatusChartProps {
  metrics: AssetDashboardMetrics
}

interface StatusSegment {
  key: string
  label: string
  count: number
  percentage: number
  barWidth: number
  colorClass: string
  bgLightClass: string
  dotClass: string
}

const MIN_VISIBLE_WIDTH = 3

function normalizeBarWidths(rawWidths: number[]): number[] {
  const sum = rawWidths.reduce((acc, w) => acc + w, 0)
  if (sum <= 100) return rawWidths

  // Preserve minimum visibility for small non-zero segments by shrinking larger segments proportionally.
  const excess = sum - 100
  const adjustableTotal = rawWidths.reduce((acc, w) => acc + Math.max(0, w - MIN_VISIBLE_WIDTH), 0)

  if (adjustableTotal <= 0) {
    const scale = 100 / sum
    return rawWidths.map((w) => Math.floor(w * scale * 100) / 100)
  }

  return rawWidths.map((w) => {
    const adjustable = Math.max(0, w - MIN_VISIBLE_WIDTH)
    if (adjustable === 0) return w
    const reduced = w - (adjustable / adjustableTotal) * excess
    return Math.floor(reduced * 100) / 100
  })
}

export function AssetStatusChart({ metrics }: AssetStatusChartProps) {
  const t = useTranslations("dashboard.assetStatusChart")
  const { formatNumber } = useFormatters()

  const hasData = metrics.total > 0
  const total = hasData ? metrics.total : 1 // Mencegah division by zero

  const segments: StatusSegment[] = React.useMemo(() => {
    const base = [
      {
        key: "assigned",
        label: t("assigned"),
        count: metrics.assigned,
        percentage: hasData ? Math.round((metrics.assigned / total) * 100) : 0,
        colorClass: "bg-blue-500",
        bgLightClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
        dotClass: "bg-blue-500",
      },
      {
        key: "available",
        label: t("available"),
        count: metrics.available,
        percentage: hasData ? Math.round((metrics.available / total) * 100) : 0,
        colorClass: "bg-emerald-500",
        bgLightClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        dotClass: "bg-emerald-500",
      },
      {
        key: "maintenance",
        label: t("maintenance"),
        count: metrics.maintenance,
        percentage: hasData ? Math.round((metrics.maintenance / total) * 100) : 0,
        colorClass: "bg-amber-500",
        bgLightClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        dotClass: "bg-amber-500",
      },
      {
        key: "retired",
        label: t("retired"),
        count: metrics.retired,
        percentage: hasData ? Math.round((metrics.retired / total) * 100) : 0,
        colorClass: "bg-slate-400 dark:bg-slate-500",
        bgLightClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
        dotClass: "bg-slate-400",
      },
    ]

    const rawWidths = base.map((seg) =>
      seg.count > 0 ? Math.max((seg.count / total) * 100, MIN_VISIBLE_WIDTH) : 0,
    )
    const normalizedWidths = hasData ? normalizeBarWidths(rawWidths) : base.map(() => 0)

    return base.map((seg, index) => ({
      ...seg,
      barWidth: normalizedWidths[index] ?? 0,
    }))
  }, [hasData, metrics, t, total])

  return (
    <Card data-testid="asset-status-chart" className="flex flex-col justify-between">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold text-foreground">{t("title")}</CardTitle>
          <span className="text-xs font-medium text-muted-foreground">
            {t("totalUnits", { total: formatNumber(metrics.total) })}
          </span>
        </div>
        <CardDescription className="text-xs">{t("description")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!hasData ? (
          <div
            data-testid="asset-status-chart-empty"
            className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-border/70 p-4 text-center text-xs text-muted-foreground"
          >
            {t("empty")}
          </div>
        ) : (
          <TooltipProvider delay={150}>
            {/* Multi-segment distribution visual bar */}
            <div
              role="progressbar"
              aria-label={t("progressAria")}
              aria-valuenow={metrics.allocationRate}
              aria-valuemin={0}
              aria-valuemax={100}
              className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted/70 p-0.5 shadow-inner"
            >
              {segments.map((seg) => {
                if (seg.barWidth <= 0) return null
                const labelText = `${seg.label}: ${formatNumber(seg.count)} (${seg.percentage}%)`
                return (
                  <Tooltip key={seg.key}>
                    <TooltipTrigger
                      render={
                        <Link
                          href={`/assets?status=${seg.key}`}
                          aria-label={labelText}
                          style={{ width: `${seg.barWidth}%` }}
                          className={`${seg.colorClass} block h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full hover:opacity-85 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none`}
                        />
                      }
                    />
                    <TooltipContent>{labelText}</TooltipContent>
                  </Tooltip>
                )
              })}
            </div>
          </TooltipProvider>
        )}

        {/* Legend & Breakdown grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {segments.map((seg) => (
            <Link
              key={seg.key}
              href={`/assets?status=${seg.key}`}
              data-testid={`status-segment-${seg.key}`}
              className="flex flex-col rounded-lg border border-border/60 bg-muted/30 p-2.5 transition-colors hover:border-primary/40 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${seg.dotClass}`}
                />
                <span className="truncate font-medium">{seg.label}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="text-sm font-bold text-foreground">{formatNumber(seg.count)}</span>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {seg.percentage}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
