"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

export interface ColumnSortable {
  getCanSort: () => boolean
  getIsSorted: () => false | "asc" | "desc"
  toggleSorting: (desc?: boolean, isMulti?: boolean) => void
}

interface DataTableColumnHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  column: ColumnSortable
  title: string
}

function BaseDataTableColumnHeader({ column, title, className }: DataTableColumnHeaderProps) {
  const t = useTranslations("common")

  if (!column.getCanSort()) {
    return (
      <div className={cn("text-xs font-semibold text-muted-foreground", className)}>{title}</div>
    )
  }

  const isSorted = column.getIsSorted()
  const sortActionLabel =
    isSorted === "asc"
      ? t("sortAscAria", { title })
      : isSorted === "desc"
        ? t("sortDescAria", { title })
        : t("sortNoneAria", { title })

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        variant="ghost"
        size="xs"
        className={cn(
          "group -ml-2 h-7 px-2 font-semibold transition-colors duration-150 data-[state=open]:bg-accent motion-reduce:transition-none",
          isSorted ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
        onClick={() => column.toggleSorting()}
        aria-label={sortActionLabel}
      >
        <span>{title}</span>
        {isSorted === "desc" ? (
          <ArrowDown className="ml-1 size-3.5 text-foreground transition-transform duration-200 group-hover:translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
        ) : isSorted === "asc" ? (
          <ArrowUp className="ml-1 size-3.5 text-foreground transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
        ) : (
          <ArrowUpDown className="ml-1 size-3.5 opacity-50 transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none" />
        )}
      </Button>
    </div>
  )
}

export const DataTableColumnHeader = React.memo(BaseDataTableColumnHeader, () => false)
