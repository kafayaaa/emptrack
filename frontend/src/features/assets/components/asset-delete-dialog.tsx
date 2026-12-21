"use client"

import * as React from "react"
import { Loader2, Trash2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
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

import { useDeleteAsset } from "../hooks/use-delete-asset"
import type { Asset } from "../types"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface AssetDeleteDialogProps {
  asset: Pick<Asset, "id" | "name" | "assetTag">
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  redirectToIndex?: boolean
  className?: string
}

export function AssetDeleteDialog({
  asset,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  redirectToIndex = false,
  className,
}: AssetDeleteDialogProps) {
  const t = useTranslations("assets.form")
  const tCommon = useTranslations("common")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useDeleteAsset({
    assetName: asset.name,
    redirectToIndex,
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending && !nextOpen) return
      setIsOpen(nextOpen)
    },
    [isPending, setIsOpen],
  )

  const handleConfirmDelete = React.useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (isPending) return
      try {
        await mutateAsync(asset.id)
        setIsOpen(false)
      } catch {
        // Error ditangani via toast oleh useDeleteAsset
      }
    },
    [asset.id, isPending, mutateAsync, setIsOpen],
  )

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <AlertDialogTrigger
          render={
            trigger ? (
              (trigger as React.ReactElement)
            ) : (
              <Button
                variant="destructive"
                size="sm"
                className="gap-2 text-xs"
                aria-label={`${t("deleteTrigger")} ${asset.name}`}
                data-testid={`open-delete-asset-dialog-button-${asset.id}`}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>{t("deleteTrigger")}</span>
              </Button>
            )
          }
        />
      )}

      <AlertDialogContent
        data-testid="asset-delete-dialog"
        className={cn("sm:max-w-md", className)}
      >
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Trash2 className="size-6" aria-hidden="true" />
          </AlertDialogMedia>

          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("deleteDescription", { name: asset.name, tag: asset.assetTag })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending}
            aria-busy={isPending}
            data-testid="confirm-delete-asset-button"
          >
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />}
            {isPending ? tCommon("archiving") : tCommon("archive")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
