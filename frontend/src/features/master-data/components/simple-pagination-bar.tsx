"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { useFormatters } from "@/i18n"

export interface SimplePaginationBarProps {
  page: number
  totalPages: number
  total: number
  isFetching?: boolean
  onPageChange: (page: number) => void
  itemLabel?: string
}

export function SimplePaginationBar({
  page,
  totalPages,
  total,
  isFetching = false,
  onPageChange,
  itemLabel,
}: SimplePaginationBarProps) {
  const t = useTranslations("common")
  const { formatNumber } = useFormatters()
  const safeTotalPages = Math.max(totalPages, 1)
  const resolvedLabel = itemLabel ?? t("items.data")

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground sm:flex-row">
      <span>
        {t("simplePaginationSummary", {
          total: formatNumber(total),
          itemLabel: resolvedLabel,
        })}
        {total > 0 && (
          <>
            {" "}
            {t("simplePaginationPage", {
              page: formatNumber(page),
              totalPages: formatNumber(safeTotalPages),
            })}
          </>
        )}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page <= 1 || isFetching}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="h-8 gap-1 px-2.5 text-xs"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span>{t("previous")}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= safeTotalPages || isFetching}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="h-8 gap-1 px-2.5 text-xs"
        >
          <span>{t("next")}</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
