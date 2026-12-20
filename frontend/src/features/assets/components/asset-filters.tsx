"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { DataTableSelectFilter } from "@/components/shared/data-table"
import { ASSET_CATEGORIES } from "../constants"

export interface AssetFiltersState {
  category?: string
  status?: string
  assignedTo?: string
}

export interface AssetFiltersProps {
  filters: AssetFiltersState
  onFiltersChange: (filters: AssetFiltersState) => void
  onResetFilters?: () => void
  showAssignedFilter?: boolean
  className?: string
}

export function AssetFilters({
  filters,
  onFiltersChange,
  onResetFilters,
  showAssignedFilter = true,
  className,
}: AssetFiltersProps) {
  const t = useTranslations("assets.filters")
  const tStatus = useTranslations("assets.status")
  const tAssigned = useTranslations("assets.assignedFilter")
  const tCommon = useTranslations("common")
  const { category, status, assignedTo } = filters

  const statusOptions = React.useMemo(
    () => [
      { value: "available", label: tStatus("available") },
      { value: "assigned", label: tStatus("assigned") },
      { value: "maintenance", label: tStatus("maintenance") },
      { value: "retired", label: tStatus("retired") },
    ],
    [tStatus],
  )

  const assignedOptions = React.useMemo(
    () => [
      { value: "assigned", label: tAssigned("assigned") },
      { value: "unassigned", label: tAssigned("unassigned") },
    ],
    [tAssigned],
  )

  const handleCategoryChange = React.useCallback(
    (nextCategory: string) => {
      onFiltersChange({
        ...filters,
        category: nextCategory || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const handleStatusChange = React.useCallback(
    (nextStatus: string) => {
      onFiltersChange({
        ...filters,
        status: nextStatus || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const handleAssignedToChange = React.useCallback(
    (nextAssignedTo: string) => {
      onFiltersChange({
        ...filters,
        assignedTo: nextAssignedTo || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const hasActiveFilters = Boolean(category || status || (showAssignedFilter && assignedTo))

  const handleReset = React.useCallback(() => {
    if (onResetFilters) {
      onResetFilters()
    } else {
      onFiltersChange({
        category: undefined,
        status: undefined,
        assignedTo: undefined,
      })
    }
  }, [onResetFilters, onFiltersChange])

  return (
    <div
      data-testid="asset-filters-bar"
      className={`flex flex-wrap items-center gap-2 ${className ?? ""}`.trim()}
    >
      <DataTableSelectFilter
        title={t("category")}
        options={ASSET_CATEGORIES}
        value={category}
        onValueChange={handleCategoryChange}
        ariaLabel={t("categoryAria")}
      />

      <DataTableSelectFilter
        title={t("status")}
        options={statusOptions}
        value={status}
        onValueChange={handleStatusChange}
        ariaLabel={t("statusAria")}
      />

      {showAssignedFilter && (
        <DataTableSelectFilter
          title={t("assignment")}
          options={assignedOptions}
          value={assignedTo}
          onValueChange={handleAssignedToChange}
          ariaLabel={t("assignmentAria")}
        />
      )}

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleReset}
          className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          aria-label={t("resetAria")}
        >
          <RotateCcw className="size-3.5" />
          <span>{tCommon("resetFilter")}</span>
        </Button>
      )}
    </div>
  )
}
