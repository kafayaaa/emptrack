"use client"

import * as React from "react"
import Link from "next/link"
import { Box, Calendar, Coins, Laptop, Monitor, Smartphone, User } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { useFormatters } from "@/i18n"
import { usePrefetchEmployee } from "@/features/employees/hooks"
import { usePrefetchAsset } from "../hooks"
import type { Asset, AssetCategory } from "../types"
import { AssetStatusBadge } from "./asset-status-badge"

export interface AssetMobileCardProps {
  asset: Asset
  isSelected?: boolean
  onSelectChange?: (selected: boolean) => void
  canLinkEmployee?: boolean
  showCost?: boolean
  actionsSlot?: React.ReactNode
}

function getCategoryIcon(category: AssetCategory) {
  switch (category) {
    case "Laptop":
      return <Laptop className="size-4" />
    case "Monitor":
      return <Monitor className="size-4" />
    case "Mobile Device":
      return <Smartphone className="size-4" />
    default:
      return <Box className="size-4" />
  }
}

function BaseAssetMobileCard({
  asset,
  isSelected = false,
  onSelectChange,
  canLinkEmployee = true,
  showCost = true,
  actionsSlot,
}: AssetMobileCardProps) {
  const t = useTranslations("assets")
  const { formatDate, formatCurrency } = useFormatters()
  const { prefetchEmployee } = usePrefetchEmployee()
  const { prefetchAsset } = usePrefetchAsset()

  return (
    <div
      data-testid={`asset-mobile-card-${asset.id}`}
      data-selected={isSelected ? "true" : undefined}
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-2xs transition-all duration-200 motion-reduce:transition-none",
        isSelected
          ? "border-primary/80 bg-primary/5 shadow-xs ring-1 ring-primary/30"
          : "border-border hover:border-border/80 hover:shadow-xs",
      )}
    >
      {/* Top Header: Name, Asset Tag, Status Badge, and Row Actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          {onSelectChange ? (
            <div className="-m-1.5 flex shrink-0 p-1.5 pt-2">
              <Checkbox
                checked={isSelected}
                onCheckedChange={onSelectChange}
                aria-label={t("mobile.selectAria", { name: asset.name })}
                data-testid={`asset-mobile-checkbox-${asset.id}`}
              />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
            >
              {getCategoryIcon(asset.category)}
            </div>
          )}
          <div className="flex min-w-0 flex-col">
            <Link
              href={`/assets/${asset.id}`}
              onMouseEnter={() => prefetchAsset(asset.id)}
              onFocus={() => prefetchAsset(asset.id)}
              onTouchStart={() => prefetchAsset(asset.id)}
              className="block touch-manipulation truncate py-0.5 font-semibold text-foreground transition-colors hover:text-primary hover:underline"
            >
              {asset.name}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono font-medium text-foreground">{asset.assetTag}</span>
              <span aria-hidden="true">•</span>
              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                {asset.category}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <AssetStatusBadge status={asset.status} className="shrink-0 text-[11px]" />
          {actionsSlot}
        </div>
      </div>

      {/* Model & Specifications */}
      <div className="rounded-md bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{asset.model}</span>
        {asset.serialNumber && (
          <span className="ml-1.5 font-mono text-[11px] break-all text-muted-foreground/80">
            (SN: {asset.serialNumber})
          </span>
        )}
      </div>

      {/* Bottom Metadata: Assigned To, Cost, and Purchase Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
        <div className="flex min-w-0 items-center gap-1.5">
          <User className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span className="truncate">
            {asset.assignedTo?.fullName ? (
              asset.assignedToId && canLinkEmployee ? (
                <Link
                  href={`/employees/${asset.assignedToId}`}
                  onMouseEnter={() => prefetchEmployee(asset.assignedToId!)}
                  onFocus={() => prefetchEmployee(asset.assignedToId!)}
                  onTouchStart={() => prefetchEmployee(asset.assignedToId!)}
                  className="touch-manipulation py-0.5 font-medium text-foreground transition-colors hover:text-primary hover:underline"
                  data-testid={`asset-mobile-assigned-employee-${asset.id}`}
                >
                  {asset.assignedTo.fullName}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{asset.assignedTo.fullName}</span>
              )
            ) : (
              <span className="text-muted-foreground italic">{t("unassigned")}</span>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {showCost && asset.purchaseCost !== undefined && (
            <div
              data-testid={`asset-mobile-cost-${asset.id}`}
              className="flex items-center gap-1 font-mono text-[11px] font-medium text-foreground tabular-nums"
            >
              <Coins className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{formatCurrency(asset.purchaseCost)}</span>
            </div>
          )}

          {asset.purchaseDate && (
            <div className="flex items-center gap-1">
              <Calendar className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
              <time dateTime={asset.purchaseDate}>{formatDate(asset.purchaseDate)}</time>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export const AssetMobileCard = React.memo(BaseAssetMobileCard)
