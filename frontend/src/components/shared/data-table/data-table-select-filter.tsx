"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

export interface DataTableSelectFilterOption {
  value: string
  label: string
}

export interface DataTableSelectFilterProps {
  title: string
  options: readonly (DataTableSelectFilterOption | string)[]
  value?: string
  onValueChange: (value: string) => void
  allLabel?: string
  className?: string
  size?: "sm" | "default"
  ariaLabel?: string
}

const ALL_VALUE = "__ALL__"

/**
 * Reusable faceted single-select filter dropdown for DataTables.
 */
export function DataTableSelectFilter({
  title,
  options,
  value,
  onValueChange,
  allLabel,
  className,
  size = "sm",
  ariaLabel,
}: DataTableSelectFilterProps) {
  const t = useTranslations("common")

  const normalizedOptions: DataTableSelectFilterOption[] = React.useMemo(() => {
    return options.map((opt) => (typeof opt === "string" ? { value: opt, label: opt } : opt))
  }, [options])

  const selectValue = value ?? ""
  const defaultAllLabel = allLabel ?? t("allOf", { title })

  const currentLabel = React.useMemo(() => {
    if (!selectValue || selectValue === ALL_VALUE) return defaultAllLabel
    const matched = normalizedOptions.find((o) => o.value === selectValue)
    return matched ? matched.label : selectValue
  }, [selectValue, defaultAllLabel, normalizedOptions])

  const effectiveAriaLabel = ariaLabel
    ? t("filterValueAria", { label: ariaLabel, value: currentLabel })
    : t("filterBy", { title, value: currentLabel })

  const handleValueChange = React.useCallback(
    (nextVal: string | null) => {
      if (!nextVal || nextVal === ALL_VALUE) {
        onValueChange("")
      } else {
        onValueChange(nextVal)
      }
    },
    [onValueChange],
  )

  return (
    <Select value={selectValue} onValueChange={handleValueChange}>
      <SelectTrigger
        size={size}
        aria-label={effectiveAriaLabel}
        className={cn(
          "h-8 rounded-md border border-input bg-background text-xs font-medium",
          className,
        )}
      >
        <span className="mr-1 text-muted-foreground">{title}:</span>
        <SelectValue placeholder={defaultAllLabel}>
          {(val) => {
            if (!val || val === ALL_VALUE) return defaultAllLabel
            const matched = normalizedOptions.find((o) => o.value === val)
            return matched ? matched.label : val
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className="min-w-40 text-xs">
        <SelectItem value={ALL_VALUE}>{defaultAllLabel}</SelectItem>
        {normalizedOptions.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
