"use client"

import * as React from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Loader2, RotateCcw } from "lucide-react"
import { cn } from "cn"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { useAuth, PERMISSIONS } from "@/features/auth"
import { useControllableState } from "@/hooks/use-controllable-state"
import { formatDate } from "@/lib/date"
import { applyServerValidationErrors } from "@/lib/form"
import { useReturnAsset } from "../hooks/use-return-asset"
import {
  returnAssetSchema,
  type ReturnAssetInput,
  type ReturnAssetValues,
} from "../schema/asset-form.schema"
import type { Asset } from "../types"

export const RETURN_ASSET_FORM_FIELDS = ["notes"] as const

export interface AssetReturnFormProps {
  asset: Asset
  isSubmitting?: boolean
  onSubmit: (values: ReturnAssetValues) => Promise<void>
  onCancel?: () => void
}

/**
 * Formulir pengembalian aset dengan ringkasan pemegang saat ini dan catatan kondisi (EMPTRACK-194).
 */
export function AssetReturnForm({
  asset,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: AssetReturnFormProps) {
  const [formError, setFormError] = React.useState<string | null>(null)

  const form = useForm<ReturnAssetInput, unknown, ReturnAssetValues>({
    resolver: zodResolver(returnAssetSchema),
    defaultValues: {
      notes: "",
    },
    mode: "onTouched",
  })

  const watchedNotes = useWatch({ control: form.control, name: "notes" }) ?? ""

  const handleValid = async (values: ReturnAssetValues) => {
    setFormError(null)
    try {
      await onSubmit({
        notes: values.notes?.trim() || null,
      })
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: RETURN_ASSET_FORM_FIELDS,
      })

      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        const description =
          mapping.unmappedMessages.length > 0
            ? mapping.unmappedMessages.join(" ")
            : err instanceof Error
              ? err.message
              : "Terjadi kesalahan sistem saat mengembalikan aset."
        setFormError(description)
        toast.error("Gagal Mengembalikan Aset", { description })
      }
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValid)}
        className="space-y-4"
        noValidate
        data-testid="asset-return-form"
      >
        {formError && (
          <div
            role="alert"
            data-testid="asset-return-error"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="rounded-lg border border-border/70 bg-muted/40 p-3 text-xs">
          <p className="font-medium text-foreground">
            {asset.name} <span className="font-mono text-muted-foreground">({asset.assetTag})</span>
          </p>
          {asset.assignedTo ? (
            <p className="mt-1 text-muted-foreground">
              Saat ini dipegang oleh{" "}
              <span className="font-medium text-foreground">{asset.assignedTo.fullName}</span> (
              <span className="font-mono">{asset.assignedTo.employeeNumber}</span>
              {" • "}
              {asset.assignedTo.department})
              {asset.assignedAt ? ` sejak ${formatDate(asset.assignedAt)}` : ""}.
            </p>
          ) : (
            <p className="mt-1 text-muted-foreground">
              Aset akan dikembalikan ke status tersedia di pool inventaris.
            </p>
          )}
        </div>

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Kondisi &amp; Catatan Pengembalian (Opsional)</FormLabel>
                <span className="text-[11px] text-muted-foreground">{watchedNotes.length}/500</span>
              </div>
              <FormControl>
                <Textarea
                  placeholder="misal: Kondisi fisik baik, charger lengkap, tidak ada kerusakan."
                  disabled={isSubmitting}
                  value={field.value ?? ""}
                  onChange={(event) => field.onChange(event.target.value)}
                  maxLength={500}
                  rows={3}
                  data-testid="return-notes-input"
                />
              </FormControl>
              <FormDescription>
                Catatan ini disimpan permanen pada riwayat pengembalian tanpa mengubah snapshot
                penugasan awal.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-end gap-2 border-t pt-4">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Batal
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="gap-1.5"
            data-testid="submit-return-asset-button"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="size-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? "Mengembalikan..." : "Konfirmasi Pengembalian"}</span>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export interface AssetReturnDialogProps {
  asset: Asset
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}

/**
 * Dialog transaksional untuk mengembalikan aset yang sedang ditugaskan
 * melalui POST /api/assets/[id]/return (EMPTRACK-194).
 */
export function AssetReturnDialog({
  asset,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  className,
}: AssetReturnDialogProps) {
  const { hasPermission } = useAuth()
  const canReturn = hasPermission(PERMISSIONS.assetsReturn)

  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useReturnAsset(asset.id, {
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
    async (values: ReturnAssetValues) => {
      if (isPending) return
      await mutateAsync(values)
      setIsOpen(false)
    },
    [isPending, mutateAsync, setIsOpen],
  )

  if (!canReturn) {
    return null
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== undefined ? (
        <DialogTrigger render={trigger as React.ReactElement} />
      ) : (
        <DialogTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              data-testid="asset-return-button"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Kembalikan Aset</span>
            </Button>
          }
        />
      )}

      <DialogContent
        showCloseButton={!isPending}
        data-testid="asset-return-dialog"
        className={cn("max-h-[90vh] overflow-y-auto sm:max-w-lg", className)}
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Kembalikan Aset</DialogTitle>
          <DialogDescription>
            Kembalikan <span className="font-medium text-foreground">{asset.name}</span> (
            <span className="font-mono text-foreground">{asset.assetTag}</span>) ke inventaris
            tersedia.
          </DialogDescription>
        </DialogHeader>

        <div className="pt-1">
          <AssetReturnForm
            asset={asset}
            isSubmitting={isPending}
            onSubmit={handleSubmit}
            onCancel={() => {
              if (!isPending) setIsOpen(false)
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
