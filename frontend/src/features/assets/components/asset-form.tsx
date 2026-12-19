"use client"

import * as React from "react"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { cn } from "cn"
import { Loader2, RotateCcw, UserCheck } from "lucide-react"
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
  assetFormSchema,
  defaultAssetFormValues,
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

const STATUS_LABELS: Record<AssetStatus, string> = {
  available: "Available (Tersedia)",
  assigned: "Assigned (Ditugaskan)",
  maintenance: "Maintenance (Perbaikan)",
  retired: "Retired (Afkir / Pensiun)",
}

/**
 * Komponen formulir aset inventaris dengan validasi Zod dan integrasi react-hook-form (shadcn Form).
 * Mendukung mode Tambah (Create) dan Edit; penugasan dan pengembalian diarahkan ke endpoint transaksional (EMPTRACK-194).
 */
export function AssetForm({
  initialData,
  onSubmit,
  onCancel,
  onRequestAssign,
  onRequestReturn,
  isSubmitting = false,
  className,
}: AssetFormProps) {
  const isEditMode = Boolean(initialData?.id)
  const isCurrentlyAssigned = isEditMode && initialData?.status === "assigned"

  const defaultValues: AssetFormInput = React.useMemo(() => {
    if (!initialData) return defaultAssetFormValues

    return {
      assetTag: initialData.assetTag ?? "",
      name: initialData.name ?? "",
      category: (initialData.category as AssetCategory) ?? defaultAssetFormValues.category,
      model: initialData.model ?? "",
      serialNumber: initialData.serialNumber ?? "",
      status: (initialData.status as AssetStatus) ?? defaultAssetFormValues.status,
      purchaseDate: initialData.purchaseDate ?? defaultAssetFormValues.purchaseDate,
      purchaseCost: initialData.purchaseCost ?? 0,
      assignedToId: initialData.assignedToId ?? "",
      notes: initialData.notes ?? "",
    }
  }, [initialData])

  const form = useForm<AssetFormInput, unknown, AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    defaultValues,
    mode: "onTouched",
  })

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
              : "Terjadi kesalahan sistem saat menyimpan data aset."

        toast.error("Gagal Menyimpan Data Aset", { description })
      }
    }
  }

  const handleInvalid = (errors: FieldErrors<AssetFormInput>) => {
    const errorCount = Object.keys(errors).length
    toast.error("Validasi Formulir Gagal", {
      description: `Terdapat ${errorCount} kolom yang belum terisi dengan benar. Mohon periksa kolom bertanda merah.`,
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
            <h3 className="text-base font-semibold text-foreground">
              Identitas & Spesifikasi Aset
            </h3>
            <p className="text-sm text-muted-foreground">
              Nama perangkat, kategori, dan nomor seri identitas hardware.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama Aset</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="misal: MacBook Pro 16 M3 Max"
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
              name="assetTag"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tag Aset (Opsional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="misal: AST-00123 (otomatis jika kosong)"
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
                  <FormLabel>Kategori Aset</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val as AssetCategory)}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih Kategori">
                          {(val) => val || "Pilih Kategori"}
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
                  <FormLabel>Model / Spesifikasi</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="misal: M3 Max / 36GB RAM / 1TB SSD"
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
              name="serialNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nomor Seri (Serial Number)</FormLabel>
                  <FormControl>
                    <Input placeholder="misal: C02G1234MD6R" disabled={isSubmitting} {...field} />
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
            <h3 className="text-base font-semibold text-foreground">Status & Penugasan Karyawan</h3>
            <p className="text-sm text-muted-foreground">
              Lifecycle aset dan relasi penugasan ke pegawai perusahaan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status Operasional</FormLabel>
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
                        <SelectValue placeholder="Pilih Status">
                          {(val) => (val ? STATUS_LABELS[val as AssetStatus] : "Pilih Status")}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {selectableStatuses.map((st) => (
                        <SelectItem key={st} value={st}>
                          {STATUS_LABELS[st]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {isCurrentlyAssigned
                      ? "Status tidak dapat diubah selama aset ditugaskan. Kembalikan aset terlebih dahulu."
                      : "Status 'Assigned' hanya dapat diatur melalui alur Tugaskan Aset."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <p className="text-sm leading-none font-medium text-foreground">Penugasan Karyawan</p>
              <div
                data-testid="asset-form-assignment-cta"
                className="flex flex-col gap-2.5 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs"
              >
                {isCurrentlyAssigned ? (
                  <>
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        {initialData?.assignedTo?.fullName ?? "Sedang ditugaskan ke karyawan"}
                      </p>
                      {initialData?.assignedTo && (
                        <p className="text-muted-foreground">
                          <span className="font-mono">{initialData.assignedTo.employeeNumber}</span>
                          {" • "}
                          {initialData.assignedTo.department}
                        </p>
                      )}
                      <p className="pt-0.5 text-muted-foreground">
                        Pengembalian dilakukan secara transaksional agar snapshot riwayat tercatat.
                      </p>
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
                        <span>Kembalikan Aset</span>
                      </Button>
                    )}
                  </>
                ) : isEditMode && watchedStatus === "available" ? (
                  <>
                    <p className="text-muted-foreground">
                      Aset tersedia di pool inventaris. Penugasan dilakukan melalui alur
                      transaksional agar riwayat penugasan tercatat lengkap.
                    </p>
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
                        <span>Tugaskan Aset</span>
                      </Button>
                    )}
                  </>
                ) : isEditMode ? (
                  <p className="text-muted-foreground">
                    Aset dalam status{" "}
                    <span className="font-medium text-foreground">
                      {STATUS_LABELS[(watchedStatus as AssetStatus) ?? "maintenance"]}
                    </span>{" "}
                    tidak dapat ditugaskan hingga dikembalikan ke status Available.
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Setelah aset dibuat dengan status Available, Anda dapat menugaskannya kepada
                    karyawan aktif melalui tombol{" "}
                    <strong className="text-foreground">Tugaskan Aset Ini</strong> pada halaman
                    detail aset.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Seksi 3: Finansial & Pembelian */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">Data Pengadaan & Catatan</h3>
            <p className="text-sm text-muted-foreground">
              Nilai perolehan, tanggal faktur, dan catatan kondisi tambahan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="purchaseDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tanggal Pembelian</FormLabel>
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
                  <FormLabel>Biaya Pembelian (IDR)</FormLabel>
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
                <FormLabel>Catatan Tambahan (Opsional)</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="misal: Garansi resmi hingga 2027, kondisi prima tanpa cacat fisik."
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
              Batal
            </Button>
          )}

          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? "Menyimpan..." : isEditMode ? "Simpan Perubahan" : "Tambah Aset"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
