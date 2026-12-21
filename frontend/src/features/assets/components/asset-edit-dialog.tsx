"use client"

import * as React from "react"
import { Pencil } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AssetForm } from "./asset-form"
import { useUpdateAsset } from "../hooks/use-update-asset"
import type { AssetFormValues } from "../schema/asset-form.schema"
import type { Asset } from "../types"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface AssetEditDialogProps {
  asset: Asset
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onRequestAssign?: () => void
  onRequestReturn?: () => void
  className?: string
}

export function AssetEditDialog({
  asset,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  onRequestAssign,
  onRequestReturn,
  className,
}: AssetEditDialogProps) {
  const t = useTranslations("assets.form")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useUpdateAsset(asset.id, {
    suppressErrorToast: true,
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending && !nextOpen) return
      setIsOpen(nextOpen)
    },
    [isPending, setIsOpen],
  )

  const handleSubmit = React.useCallback(
    async (values: AssetFormValues) => {
      if (isPending) return
      await mutateAsync(values)
      setIsOpen(false)
    },
    [isPending, mutateAsync, setIsOpen],
  )

  const handleRequestAssign = React.useCallback(() => {
    if (isPending) return
    setIsOpen(false)
    onRequestAssign?.()
  }, [isPending, onRequestAssign, setIsOpen])

  const handleRequestReturn = React.useCallback(() => {
    if (isPending) return
    setIsOpen(false)
    onRequestReturn?.()
  }, [isPending, onRequestReturn, setIsOpen])

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <DialogTrigger
          render={
            trigger ? (
              (trigger as React.ReactElement)
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`${t("editTrigger")} ${asset.name}`}
                data-testid={`open-edit-asset-dialog-button-${asset.id}`}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </Button>
            )
          }
        />
      )}

      <DialogContent
        showCloseButton={!isPending}
        data-testid="asset-edit-dialog"
        className={cn("max-h-[90vh] overflow-y-auto sm:max-w-2xl", className)}
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{t("editTitle")}</DialogTitle>
          <DialogDescription>
            {t("editDescription", { name: asset.name, tag: asset.assetTag })}
          </DialogDescription>
        </DialogHeader>

        <div className="pt-2">
          <AssetForm
            initialData={asset}
            onSubmit={handleSubmit}
            onCancel={() => {
              if (!isPending) setIsOpen(false)
            }}
            onRequestAssign={onRequestAssign ? handleRequestAssign : undefined}
            onRequestReturn={onRequestReturn ? handleRequestReturn : undefined}
            isSubmitting={isPending}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
