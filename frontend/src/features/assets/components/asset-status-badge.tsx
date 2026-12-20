"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"
import { cn } from "cn"
import type { AssetStatus } from "../types"

export const ASSET_STATUS_CONFIG: Record<
  AssetStatus,
  { label: string; variant: "success" | "default" | "warning" | "secondary" }
> = {
  available: {
    label: "Available",
    variant: "success",
  },
  assigned: {
    label: "Assigned",
    variant: "default",
  },
  maintenance: {
    label: "Maintenance",
    variant: "warning",
  },
  retired: {
    label: "Retired",
    variant: "secondary",
  },
}

export interface AssetStatusBadgeProps {
  status: AssetStatus | string
  className?: string
}

function BaseAssetStatusBadge({ status, className }: AssetStatusBadgeProps) {
  const t = useTranslations("assets.status")
  const isKnown = status in ASSET_STATUS_CONFIG
  const variant = isKnown
    ? ASSET_STATUS_CONFIG[status as AssetStatus].variant
    : ("outline" as const)
  const label = isKnown ? t(status as AssetStatus) : status

  return (
    <Badge variant={variant} className={cn("capitalize", className)}>
      {label}
    </Badge>
  )
}

export const AssetStatusBadge = React.memo(BaseAssetStatusBadge)
