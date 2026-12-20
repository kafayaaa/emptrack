"use client"

import * as React from "react"
import { LucideIcon, SearchX } from "lucide-react"
import { useTranslations } from "next-intl"
import { TableRow, TableCell } from "@/components/ui/table"

export interface DataTableEmptyContentProps {
  icon?: LucideIcon
  title?: string
  description?: string
  action?: React.ReactNode
  headingLevel?: "h2" | "h3"
}

export function DataTableEmptyContent({
  icon: Icon = SearchX,
  title,
  description,
  action,
  headingLevel = "h2",
}: DataTableEmptyContentProps) {
  const t = useTranslations("common")
  const Heading = headingLevel
  const resolvedTitle = title ?? t("noData")
  const resolvedDescription = description ?? t("noDataDescription")

  return (
    <div className="flex flex-col items-center justify-center gap-3.5 p-8 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground ring-1 ring-border/50">
        <Icon className="size-7 stroke-[1.75]" />
      </div>
      <div className="max-w-sm space-y-1">
        <Heading className="text-base font-semibold tracking-tight text-foreground">
          {resolvedTitle}
        </Heading>
        {resolvedDescription ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{resolvedDescription}</p>
        ) : null}
      </div>
      {action ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">{action}</div>
      ) : null}
    </div>
  )
}

export interface DataTableEmptyStateProps extends DataTableEmptyContentProps {
  colSpan: number
}

function BaseDataTableEmptyState({ colSpan, ...contentProps }: DataTableEmptyStateProps) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="h-64 text-center">
        <DataTableEmptyContent {...contentProps} />
      </TableCell>
    </TableRow>
  )
}

export const DataTableEmptyState = React.memo(BaseDataTableEmptyState)
