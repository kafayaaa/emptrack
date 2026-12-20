"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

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
  itemLabel = "data",
}: SimplePaginationBarProps) {
  const safeTotalPages = Math.max(totalPages, 1)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground sm:flex-row">
      <span>
        Total{" "}
        <strong className="font-semibold text-foreground">{total.toLocaleString("id-ID")}</strong>{" "}
        {itemLabel}
        {total > 0 && (
          <>
            {" "}
            — Halaman <strong className="font-semibold text-foreground">{page}</strong> dari{" "}
            <strong className="font-semibold text-foreground">
              {safeTotalPages.toLocaleString("id-ID")}
            </strong>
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
          <span>Sebelumnya</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={page >= safeTotalPages || isFetching}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="h-8 gap-1 px-2.5 text-xs"
        >
          <span>Berikutnya</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
