"use client"

import * as React from "react"
import { SlidersHorizontal, type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Format column id into a human-readable title.
 * e.g. "employeeNumber" -> "Employee Number", "hire_date" -> "Hire Date".
 */
export function defaultFormatColumnId(id: string): string {
  return id
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim()
}

export interface ColumnVisibilityItem {
  id: string
  getCanHide: () => boolean
  getIsVisible: () => boolean
  toggleVisibility: (value?: boolean) => void
}

export interface TableWithColumnVisibility {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getAllLeafColumns: () => any[]
  toggleAllColumnsVisible?: (value?: boolean) => void
  resetColumnVisibility?: () => void
}

export interface DataTableColumnVisibilityProps {
  table: TableWithColumnVisibility
  title?: string
  triggerLabel?: string
  triggerIcon?: LucideIcon
  align?: "start" | "center" | "end"
  getColumnLabel?: (columnId: string) => string
  showActions?: boolean
  className?: string
  contentClassName?: string
}

/**
 * Dropdown menu component allowing users to toggle column visibility on a TanStack Table.
 */
export function DataTableColumnVisibility({
  table,
  title,
  triggerLabel,
  triggerIcon: TriggerIcon = SlidersHorizontal,
  align = "end",
  getColumnLabel,
  showActions = true,
  className,
  contentClassName,
}: DataTableColumnVisibilityProps) {
  const t = useTranslations("common")
  const resolvedTitle = title ?? t("toggleColumns")
  const resolvedTriggerLabel = triggerLabel ?? t("columns")

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columns = React.useMemo<any[]>(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return table.getAllLeafColumns().filter((column: any) => column.getCanHide())
  }, [table])

  const hiddenCount = React.useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return columns.filter((col: any) => !col.getIsVisible()).length
  }, [columns])

  if (columns.length === 0) {
    return null
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn("h-8 gap-1.5 text-xs font-medium", className)}
            aria-label={t("toggleColumnsAria", { label: resolvedTriggerLabel })}
            aria-haspopup="menu"
            data-testid="data-table-column-visibility-trigger"
          >
            <TriggerIcon className="size-3.5 text-muted-foreground" />
            <span>{resolvedTriggerLabel}</span>
            {hiddenCount > 0 && (
              <span
                data-testid="data-table-hidden-column-badge"
                className="flex size-4 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary"
              >
                {hiddenCount}
              </span>
            )}
          </Button>
        }
      />
      <DropdownMenuContent
        align={align}
        className={cn("w-48 sm:w-56", contentClassName)}
        data-testid="data-table-column-visibility-content"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>{resolvedTitle}</DropdownMenuLabel>
          <DropdownMenuSeparator />

          <div className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {columns.map((column: any) => {
              const isVisible = column.getIsVisible()
              const label = getColumnLabel
                ? getColumnLabel(column.id)
                : defaultFormatColumnId(column.id)

              return (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={isVisible}
                  onCheckedChange={(checked) => column.toggleVisibility(checked)}
                  data-testid={`column-visibility-item-${column.id}`}
                >
                  <span className="truncate">{label}</span>
                </DropdownMenuCheckboxItem>
              )
            })}
          </div>
        </DropdownMenuGroup>

        {showActions && (
          <>
            <DropdownMenuSeparator />
            <div className="flex items-center justify-between px-1 py-1">
              <Button
                variant="ghost"
                size="xs"
                className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => table.toggleAllColumnsVisible?.(true)}
                data-testid="column-visibility-show-all"
              >
                {t("showAll")}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => table.resetColumnVisibility?.()}
                data-testid="column-visibility-reset"
              >
                {t("reset")}
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
