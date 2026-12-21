"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, Laptop, Calendar } from "lucide-react"
import { useTranslations } from "next-intl"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { AssetStatusBadge } from "@/features/assets/components/asset-status-badge"
import { useFormatters } from "@/i18n"
import type { DashboardRecentAsset } from "../types"

export interface RecentAssetsCardProps {
  assets: DashboardRecentAsset[]
  title?: string
  description?: string
  viewAllLabel?: string
  emptyTitle?: string
  emptyDescription?: string
}

export function RecentAssetsCard({
  assets,
  title,
  description,
  viewAllLabel,
  emptyTitle,
  emptyDescription,
}: RecentAssetsCardProps) {
  const t = useTranslations("dashboard.recentAssets")
  const { formatDate } = useFormatters()

  return (
    <Card data-testid="recent-assets-card" className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div className="min-w-0">
          <CardTitle className="text-base font-semibold text-foreground">
            {title ?? t("title")}
          </CardTitle>
          <CardDescription className="text-xs">{description ?? t("description")}</CardDescription>
        </div>
        <Link
          href="/assets"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-8 shrink-0 gap-1 text-xs text-muted-foreground hover:text-foreground",
          )}
        >
          <span>{viewAllLabel ?? t("viewAll")}</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent>
        {assets.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border/70 p-6 text-center">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground ring-1 ring-border/50">
              <Laptop className="size-5.5 stroke-[1.75]" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-0.5">
              <p className="text-xs font-semibold text-foreground">
                {emptyTitle ?? t("emptyTitle")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {emptyDescription ?? t("emptyDescription")}
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {assets.map((asset) => (
              <div
                key={asset.id}
                data-testid={`recent-asset-item-${asset.id}`}
                className="group flex items-center justify-between py-3 transition-colors duration-150 hover:bg-muted/30 motion-reduce:transition-none"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Laptop className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/assets/${asset.id}`}
                      className="block truncate text-xs font-semibold text-foreground transition-colors duration-150 group-hover:text-primary hover:underline"
                    >
                      {asset.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="font-mono">{asset.assetTag}</span>
                      <span aria-hidden="true">•</span>
                      <span>{asset.category}</span>
                      {asset.purchaseDate && (
                        <>
                          <span aria-hidden="true">•</span>
                          <time dateTime={asset.purchaseDate} className="flex items-center gap-1">
                            <Calendar className="size-3 shrink-0" aria-hidden="true" />
                            {formatDate(asset.purchaseDate)}
                          </time>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 pl-3">
                  <AssetStatusBadge status={asset.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
