"use client"

import * as React from "react"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { cn } from "cn"
import { Loader2, RotateCcw, UserCheck } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

import { ASSET_CATEGORIES, type AssetCategory, type AssetStatus } from "../schema/asset.schema"
import {
  createAssetFormSchema,
  createDefaultAssetFormValues,
  type AssetFormValues,
  type AssetFormInput,
} from "../schema/asset-form.schema"
import { applyServerValidationErrors } from "@/lib/form"
import type { Asset } from "../types"

const NON_ASSIGNED_STATUSES: readonly AssetStatus[] = ["available", "maintenance", "retired"]

export const ASSET_FORM_FIELDS = [
  "assetTag",
  "name",
  "category",
  "model",
  "serialNumber",
  "status",
  "purchaseDate",
  "purchaseCost",
  "assignedToId",
  "notes",
] as const

export interface AssetFormProps {
  /**
   * Data awal jika form digunakan untuk mode Edit.
   */
  initialData?: Partial<Asset> | null
  /**
   * Callback ketika form berhasil divalidasi dan disubmit.
   */
  onSubmit: (values: AssetFormValues) => Promise<void> | void
  /**
   * Callback ketika tombol Batal diklik.
   */
  onCancel?: () => void
  /**
   * Callback CTA untuk membuka alur Tugaskan Aset (EMPTRACK-194).
   */
  onRequestAssign?: () => void
  /**
   * Callback CTA untuk membuka alur Kembalikan Aset (EMPTRACK-194).
   */
  onRequestReturn?: () => void
  /**
   * Status loading / pending saat proses simpan sedang berjalan.
   */
  isSubmitting?: boolean
  /**
   * CSS class tambahan untuk wrapper form.
   */
  className?: string
}

export function AssetForm({
  initialData,
  onSubmit,
  onCancel,
  onRequestAssign,
  onRequestReturn,
  isSubmitting = false,
  className,
}: AssetFormProps) {
  const t = useTranslations("assets.form")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const isEditMode = Boolean(initialData?.id)
  const isCurrentlyAssigned = isEditMode && initialData?.status === "assigned"

  const statusLabels: Record<AssetStatus, string> = React.useMemo(
    () => ({
      available: t("statusOptionAvailable"),
      assigned: t("statusOptionAssigned"),
      maintenance: t("statusOptionMaintenance"),
      retired: t("statusOptionRetired"),
    }),
    [t],
  )

  const formSchema = React.useMemo(
    () =>
      createAssetFormSchema({
        assetTagMax: tValidation("assetTagMax"),
        assetTagFormat: tValidation("assetTagFormat"),
        assetNameMin: tValidation("assetNameMin"),
        assetNameMax: tValidation("assetNameMax"),
        assetNameNoHtml: tValidation("assetNameNoHtml"),
        assetCategoryInvalid: tValidation("assetCategoryInvalid"),
        assetModelMin: tValidation("assetModelMin"),
        assetModelMax: tValidation("assetModelMax"),
        assetModelNoHtml: tValidation("assetModelNoHtml"),
        serialNumberMin: tValidation("serialNumberMin"),
        serialNumberMax: tValidation("serialNumberMax"),
        serialNumberFormat: tValidation("serialNumberFormat"),
        assetStatusInvalid: tValidation("assetStatusInvalid"),
        dateFormat: tValidation("dateFormat"),
        purchaseDateInvalid: tValidation("purchaseDateInvalid"),
        purchaseCostNumber: tValidation("purchaseCostNumber"),
        purchaseCostInt: tValidation("purchaseCostInt"),
        purchaseCostMin: tValidation("purchaseCostMin"),
        purchaseCostMax: tValidation("purchaseCostMax"),
        assigneeIdMax: tValidation("assigneeIdMax"),
        assigneeIdPositive: tValidation("assigneeIdPositive"),
        assigneeRequired: tValidation("assigneeRequired"),
        notesMax: tValidation("notesMax"),
        notesHidden: tValidation("notesHidden"),
      }),
    [tValidation],
  )

  const defaultValues: AssetFormInput = React.useMemo(() => {
    const defaults = createDefaultAssetFormValues()
    if (!initialData) return defaults

    return {
      assetTag: initialData.assetTag ?? "",
      name: initialData.name ?? "",
      category: (initialData.category as AssetCategory) ?? defaults.category,
      model: initialData.model ?? "",
      serialNumber: initialData.serialNumber ?? "",
      status: (initialData.status as AssetStatus) ?? defaults.status,
      purchaseDate: initialData.purchaseDate ?? defaults.purchaseDate,
      purchaseCost: initialData.purchaseCost ?? 0,
      assignedToId: initialData.assignedToId ?? "",
      notes: initialData.notes ?? "",
    }
  }, [initialData])

  const form = useForm<AssetFormInput, unknown, AssetFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onTouched",
    reValidateMode: "onChange",
  })

  React.useEffect(() => {
    form.reset(defaultValues)
  }, [defaultValues, form])

  const watchedStatus = useWatch({
    control: form.control,
    name: "status",
  })

  const selectableStatuses = isCurrentlyAssigned
    ? (["assigned"] as readonly AssetStatus[])
    : NON_ASSIGNED_STATUSES

  const handleValid = async (values: AssetFormValues) => {
    try {
      await onSubmit(values)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: ASSET_FORM_FIELDS,
      })

      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        const description =
          mapping.unmappedMessages.length > 0
            ? mapping.unmappedMessages.join(" ")
            : err instanceof Error
              ? err.message
              : t("saveErrorFallback")

        toast.error(t("saveErrorTitle"), { description })
      }
    }
  }

  const handleInvalid = (errors: FieldErrors<AssetFormInput>) => {
    const errorCount = Object.keys(errors).length
    toast.error(t("validationFailedTitle"), {
      description: t("validationFailedDesc", { count: errorCount }),
    })
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValid, handleInvalid)}
        className={cn("space-y-6", className)}
        noValidate
      >
        {/* Seksi 1: Informasi Dasar Aset */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">{t("sectionIdentityTitle")}</h3>
            <p className="text-sm text-muted-foreground">{t("sectionIdentityDesc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("name")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="assetTag"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("assetTagOptional")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("assetTagAutoPlaceholder")}
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("category")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val as AssetCategory)}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("categoryPlaceholder")}>
                          {(val) => val || t("categoryPlaceholder")}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ASSET_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="model"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("model")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("modelPlaceholder")} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="serialNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("serialNumber")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("serialNumberPlaceholder")}
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Seksi 2: Status Operasional & Penugasan Karyawan */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">{t("sectionStatusTitle")}</h3>
            <p className="text-sm text-muted-foreground">{t("sectionStatusDesc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("status")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => {
                      field.onChange(val as AssetStatus)
                      if (val !== "assigned") {
                        form.setValue("assignedToId", "", { shouldValidate: true })
                      }
                    }}
                    disabled={isSubmitting || isCurrentlyAssigned}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("statusPlaceholder")}>
                          {(val) =>
                            val ? statusLabels[val as AssetStatus] : t("statusPlaceholder")
                          }
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {selectableStatuses.map((st) => (
                        <SelectItem key={st} value={st}>
                          {statusLabels[st]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {isCurrentlyAssigned ? t("statusLockedHint") : t("statusAssignedHint")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <p className="text-sm leading-none font-medium text-foreground">
                {t("assignmentFieldLabel")}
              </p>
              <div
                data-testid="asset-form-assignment-cta"
                className="flex flex-col gap-2.5 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs"
              >
                {isCurrentlyAssigned ? (
                  <>
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        {initialData?.assignedTo?.fullName ?? t("currentlyAssignedFallback")}
                      </p>
                      {initialData?.assignedTo && (
                        <p className="text-muted-foreground">
                          <span className="font-mono">{initialData.assignedTo.employeeNumber}</span>
                          {" • "}
                          {initialData.assignedTo.department}
                        </p>
                      )}
                      <p className="pt-0.5 text-muted-foreground">{t("returnTransactionalHint")}</p>
                    </div>
                    {onRequestReturn && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={onRequestReturn}
                        className="w-fit gap-1.5"
                        data-testid="asset-form-return-cta"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>{t("returnCta")}</span>
                      </Button>
                    )}
                  </>
                ) : isEditMode && watchedStatus === "available" ? (
                  <>
                    <p className="text-muted-foreground">{t("availablePoolHint")}</p>
                    {onRequestAssign && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={onRequestAssign}
                        className="w-fit gap-1.5"
                        data-testid="asset-form-assign-cta"
                      >
                        <UserCheck className="size-3.5" aria-hidden="true" />
                        <span>{t("assignCta")}</span>
                      </Button>
                    )}
                  </>
                ) : isEditMode ? (
                  <p className="text-muted-foreground">
                    {t("unavailableStatusHint", {
                      status: statusLabels[(watchedStatus as AssetStatus) ?? "maintenance"],
                    })}
                  </p>
                ) : (
                  <p className="text-muted-foreground">{t("createAssignHint")}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Seksi 3: Finansial & Pembelian */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">
              {t("sectionProcurementTitle")}
            </h3>
            <p className="text-sm text-muted-foreground">{t("sectionProcurementDesc")}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="purchaseDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("purchaseDate")}</FormLabel>
                  <FormControl>
                    <Input type="date" disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="purchaseCost"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("purchaseCost")}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      placeholder="0"
                      disabled={isSubmitting}
                      value={
                        typeof field.value === "number" || typeof field.value === "string"
                          ? field.value
                          : 0
                      }
                      onChange={(e) => {
                        const raw = e.target.value
                        if (raw === "") {
                          field.onChange(0)
                          return
                        }
                        const parsed = Number(raw)
                        field.onChange(Number.isNaN(parsed) ? raw : parsed)
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("notesOptionalLabel")}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t("notesFormPlaceholder")}
                    disabled={isSubmitting}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value || null)}
                    rows={3}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Tombol Aksi */}
        <div className="flex items-center justify-end gap-3 border-t pt-4">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              {tCommon("cancel")}
            </Button>
          )}

          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? tCommon("saving") : isEditMode ? t("submitEdit") : t("createTrigger")}
          </Button>
        </div>
      </form>
    </Form>
  )
}
