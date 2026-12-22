import { z } from "zod"
import { isValidCalendarDate } from "@/lib/date"
import { ASSET_CATEGORIES, ASSET_STATUSES } from "./asset.schema"

export interface AssetFormValidationMessages {
  assetTagMax: string
  assetTagFormat: string
  assetNameMin: string
  assetNameMax: string
  assetNameNoHtml: string
  assetCategoryInvalid: string
  assetModelMin: string
  assetModelMax: string
  assetModelNoHtml: string
  serialNumberMin: string
  serialNumberMax: string
  serialNumberFormat: string
  assetStatusInvalid: string
  dateFormat: string
  purchaseDateInvalid: string
  purchaseCostNumber: string
  purchaseCostInt: string
  purchaseCostMin: string
  purchaseCostMax: string
  assigneeIdMax: string
  assigneeIdPositive: string
  assigneeRequired: string
  notesMax: string
  notesHidden: string
}

const DEFAULT_ASSET_FORM_MESSAGES: AssetFormValidationMessages = {
  assetTagMax: "Tag aset maksimal 30 karakter",
  assetTagFormat: "Format tag aset hanya boleh berisi huruf, angka, dan tanda hubung",
  assetNameMin: "Nama aset minimal 3 karakter",
  assetNameMax: "Nama aset maksimal 100 karakter",
  assetNameNoHtml: "Nama aset tidak boleh mengandung tag HTML (< atau >) atau karakter tersembunyi",
  assetCategoryInvalid: "Pilih kategori aset yang valid",
  assetModelMin: "Model/spesifikasi minimal 2 karakter",
  assetModelMax: "Model/spesifikasi maksimal 100 karakter",
  assetModelNoHtml:
    "Model/spesifikasi tidak boleh mengandung tag HTML (< atau >) atau karakter tersembunyi",
  serialNumberMin: "Serial number minimal 3 karakter",
  serialNumberMax: "Serial number maksimal 50 karakter",
  serialNumberFormat:
    "Format serial number hanya boleh berisi huruf, angka, slash, underscore, dan tanda hubung",
  assetStatusInvalid: "Pilih status aset yang valid",
  dateFormat: "Format tanggal harus YYYY-MM-DD",
  purchaseDateInvalid: "Tanggal pembelian tidak valid atau bukan tanggal kalender yang sah",
  purchaseCostNumber: "Biaya pembelian harus berupa angka",
  purchaseCostInt: "Biaya pembelian harus berupa bilangan bulat",
  purchaseCostMin: "Biaya pembelian tidak boleh negatif",
  purchaseCostMax: "Biaya pembelian maksimal Rp 1 triliun",
  assigneeIdMax: "ID Karyawan penerima maksimal 20 digit",
  assigneeIdPositive: "ID Karyawan penerima harus berupa angka positif",
  assigneeRequired: "Aset dengan status 'assigned' wajib memiliki karyawan penerima",
  notesMax: "Catatan maksimal 500 karakter",
  notesHidden: "Catatan tidak boleh mengandung karakter null atau tersembunyi",
}

function buildBaseAssetFormSchema(messages?: Partial<AssetFormValidationMessages>) {
  const m = { ...DEFAULT_ASSET_FORM_MESSAGES, ...messages }

  return z.object({
    assetTag: z
      .string()
      .trim()
      .max(30, m.assetTagMax)
      .regex(/^[A-Za-z0-9-]*$/, m.assetTagFormat)
      .optional()
      .or(z.literal("")),
    name: z
      .string()
      .trim()
      .min(3, m.assetNameMin)
      .max(100, m.assetNameMax)
      .refine(
        (val) => !val.includes("\0") && !/[<>]/.test(val) && !/[\u200B-\u200D\uFEFF]/.test(val),
        m.assetNameNoHtml,
      ),
    category: z.enum(ASSET_CATEGORIES, {
      error: m.assetCategoryInvalid,
    }),
    model: z
      .string()
      .trim()
      .min(2, m.assetModelMin)
      .max(100, m.assetModelMax)
      .refine(
        (val) => !val.includes("\0") && !/[<>]/.test(val) && !/[\u200B-\u200D\uFEFF]/.test(val),
        m.assetModelNoHtml,
      ),
    serialNumber: z
      .string()
      .trim()
      .min(3, m.serialNumberMin)
      .max(50, m.serialNumberMax)
      .regex(/^[A-Za-z0-9/_-]+$/, m.serialNumberFormat),
    status: z.enum(ASSET_STATUSES, {
      error: m.assetStatusInvalid,
    }),
    purchaseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, m.dateFormat)
      .refine((val) => isValidCalendarDate(val), m.purchaseDateInvalid),
    purchaseCost: z.coerce
      .number({ error: m.purchaseCostNumber })
      .int(m.purchaseCostInt)
      .min(0, m.purchaseCostMin)
      .max(1_000_000_000_000, m.purchaseCostMax),
    assignedToId: z
      .string()
      .trim()
      .max(20, m.assigneeIdMax)
      .refine((val) => !val || /^[1-9]\d*$/.test(val), m.assigneeIdPositive)
      .nullable()
      .optional(),
    notes: z
      .string()
      .trim()
      .max(500, m.notesMax)
      .refine(
        (val) => !val || (!val.includes("\0") && !/[\u200B-\u200D\uFEFF]/.test(val)),
        m.notesHidden,
      )
      .nullable()
      .optional(),
  })
}

/**
 * Schema dasar tanpa refinement silang agar bisa diturunkan (mis. .partial() untuk PATCH).
 */
export const baseAssetFormSchema = buildBaseAssetFormSchema()

/**
 * Factory schema validasi formulir aset dengan dukungan pesan terjemahan (i18n).
 */
export function createAssetFormSchema(messages?: Partial<AssetFormValidationMessages>) {
  const assigneeRequired =
    messages?.assigneeRequired ?? DEFAULT_ASSET_FORM_MESSAGES.assigneeRequired

  return buildBaseAssetFormSchema(messages).refine(
    (data) => {
      if (data.status === "assigned") {
        return Boolean(data.assignedToId && data.assignedToId.length > 0)
      }
      return true
    },
    {
      message: assigneeRequired,
      path: ["assignedToId"],
    },
  )
}

/**
 * Schema validasi formulir Create & Edit Asset (EMPTRACK-86 / EMPTRACK-91).
 * Mengimplementasikan validasi relasi kondisional: jika status = 'assigned',
 * maka assignedToId wajib diisi.
 */
export const assetFormSchema = createAssetFormSchema()

export const patchAssetFormSchema = baseAssetFormSchema.partial().superRefine((data, ctx) => {
  if (data.status === "assigned" && data.assignedToId !== undefined && !data.assignedToId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["assignedToId"],
      message: "Aset dengan status 'assigned' wajib memiliki karyawan penerima",
    })
  }

  if (data.status !== undefined && data.status !== "assigned" && Boolean(data.assignedToId)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["assignedToId"],
      message: "Karyawan penerima harus kosong jika status aset bukan 'assigned'",
    })
  }
})

export type AssetFormValues = z.infer<typeof assetFormSchema>
export type AssetFormInput = z.input<typeof assetFormSchema>

const assetWorkflowNotesSchema = z
  .string()
  .trim()
  .max(500, "Catatan maksimal 500 karakter")
  .refine(
    (val) => !val || (!val.includes("\0") && !/[\u200B-\u200D\uFEFF]/.test(val)),
    "Catatan tidak boleh mengandung karakter null atau tersembunyi",
  )
  .nullable()
  .optional()

/**
 * Schema validasi payload penugasan aset (POST /api/assets/[id]/assign).
 */
export const assignAssetSchema = z.object({
  employeeId: z
    .string({ error: "Pilih karyawan penerima aset" })
    .trim()
    .min(1, "Pilih karyawan penerima aset")
    .max(20, "ID Karyawan penerima maksimal 20 digit")
    .regex(/^[1-9]\d*$/, "ID Karyawan penerima harus berupa angka positif")
    .refine((val) => Number.isSafeInteger(Number(val)), "ID Karyawan penerima tidak valid"),
  notes: assetWorkflowNotesSchema,
})

export type AssignAssetValues = z.infer<typeof assignAssetSchema>
export type AssignAssetInput = z.input<typeof assignAssetSchema>

/**
 * Schema validasi payload pengembalian aset (POST /api/assets/[id]/return).
 */
export const returnAssetSchema = z.object({
  notes: assetWorkflowNotesSchema,
})

export type ReturnAssetValues = z.infer<typeof returnAssetSchema>
export type ReturnAssetInput = z.input<typeof returnAssetSchema>

/**
 * Factory nilai default formulir aset agar `purchaseDate` selalu memakai tanggal saat form dibuka.
 */
export function createDefaultAssetFormValues(): AssetFormInput {
  return {
    assetTag: "",
    name: "",
    category: "Laptop",
    model: "",
    serialNumber: "",
    status: "available",
    purchaseDate: new Date().toISOString().split("T")[0],
    purchaseCost: 0,
    assignedToId: "",
    notes: "",
  }
}

/**
 * @deprecated Gunakan `createDefaultAssetFormValues()` agar `purchaseDate` tidak basi lintas hari.
 */
export const defaultAssetFormValues: AssetFormInput = createDefaultAssetFormValues()
