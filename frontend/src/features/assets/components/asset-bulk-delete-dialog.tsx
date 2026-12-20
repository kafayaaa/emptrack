"use client"

import * as React from "react"
import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useBulkDeleteAssets } from "../hooks/use-bulk-delete-assets"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface AssetBulkDeleteDialogProps {
  assetIds: string[]
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
  className?: string
}

export function AssetBulkDeleteDialog({
  assetIds,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  onSuccess,
  className,
}: AssetBulkDeleteDialogProps) {
  const t = useTranslations("assets.bulk")
  const tCommon = useTranslations("common")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending, progress, resetProgress } = useBulkDeleteAssets({
    onSuccess: () => {
      onSuccess?.()
    },
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending) return
      setIsOpen(nextOpen)
      if (!nextOpen) {
        resetProgress()
      }
    },
    [isPending, resetProgress, setIsOpen],
  )

  const handleConfirmDelete = React.useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (isPending || assetIds.length === 0) return
      try {
        await mutateAsync(assetIds)
        setIsOpen(false)
      } catch {
        // Error ditangani via toast oleh useBulkDeleteAssets
      }
    },
    [assetIds, isPending, mutateAsync, setIsOpen],
  )

  const count = assetIds.length

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          trigger ? (
            (trigger as React.ReactElement)
          ) : (
            <Button
              variant="destructive"
              size="sm"
              disabled={count === 0}
              className="gap-2 text-xs"
              aria-label={`${t("button")} (${count})`}
              data-testid="open-bulk-delete-asset-dialog-button"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>
                {t("button")} ({count})
              </span>
            </Button>
          )
        }
      />

      <AlertDialogContent
        data-testid="asset-bulk-delete-dialog"
        className={cn("sm:max-w-md", className)}
      >
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </AlertDialogMedia>

          <AlertDialogTitle>{t("title", { count })}</AlertDialogTitle>
          <AlertDialogDescription>{t("description", { count })}</AlertDialogDescription>
        </AlertDialogHeader>

        {isPending && (
          <div
            data-testid="bulk-delete-asset-progress-container"
            className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/30 p-3"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                {t("progress")}
              </span>
              <span className="font-mono text-[11px] font-semibold text-foreground">
                {progress.current} / {progress.total} ({progress.percentage}%)
              </span>
            </div>
            <Progress value={progress.percentage} className="h-2 w-full" />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending || count === 0}
            aria-busy={isPending}
            data-testid="confirm-bulk-delete-asset-button"
          >
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
            {isPending ? tCommon("processing") : tCommon("archive")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
