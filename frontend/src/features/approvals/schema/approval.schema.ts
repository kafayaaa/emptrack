import { z } from "zod"
import { ROLE_NAMES } from "@/features/auth/lib/rbac"
import { sanitizeText } from "@/lib/validation"

export const APPROVAL_REQUEST_TYPES = [
  "asset_assignment",
  "asset_return",
  "leave",
  "promotion",
  "equipment_purchase",
] as const

export type ApprovalRequestType = (typeof APPROVAL_REQUEST_TYPES)[number]

export const APPROVAL_REQUEST_TYPE_LABELS: Record<ApprovalRequestType, string> = {
  asset_assignment: "Penugasan Aset",
  asset_return: "Pengembalian Aset",
  leave: "Cuti / Izin",
  promotion: "Promosi Jabatan",
  equipment_purchase: "Pembelian Perangkat",
}

export const APPROVAL_REQUEST_STATUSES = [
  "pending",
  "in_progress",
  "approved",
  "rejected",
  "cancelled",
] as const

export type ApprovalRequestStatus = (typeof APPROVAL_REQUEST_STATUSES)[number]

export const APPROVAL_REQUEST_STATUS_LABELS: Record<ApprovalRequestStatus, string> = {
  pending: "Menunggu",
  in_progress: "Diproses",
  approved: "Disetujui",
  rejected: "Ditolak",
  cancelled: "Dibatalkan",
}

export const APPROVAL_STEP_STATUSES = ["pending", "approved", "rejected", "skipped"] as const

export type ApprovalStepStatus = (typeof APPROVAL_STEP_STATUSES)[number]

export const APPROVAL_STEP_STATUS_LABELS: Record<ApprovalStepStatus, string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  skipped: "Dilewati",
}

export const APPROVAL_TABS = ["pending-my-approval", "my-requests", "all"] as const

export type ApprovalTab = (typeof APPROVAL_TABS)[number]

export const APPROVAL_ROLE_OPTIONS = [
  ROLE_NAMES.SuperAdmin,
  ROLE_NAMES.HrStaff,
  ROLE_NAMES.InventoryStaff,
  ROLE_NAMES.Manager,
  ROLE_NAMES.Employee,
] as const

export const POSITION_LEVEL_LABELS: Record<number, string> = {
  1: "Level 1 — Staff / IC",
  2: "Level 2 — Lead / Supervisor",
  3: "Level 3 — Manager",
  4: "Level 4 — Head / Executive",
}

export const LEAVE_TYPE_OPTIONS = [
  { value: "annual", label: "Cuti Tahunan" },
  { value: "sick", label: "Izin Sakit" },
  { value: "unpaid", label: "Cuti Tidak Berbayar" },
  { value: "emergency", label: "Keperluan Mendesak" },
  { value: "other", label: "Lainnya" },
] as const

const numericIdStringSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .pipe(z.string().regex(/^[1-9]\d{0,14}$/, "ID harus berupa angka positif yang valid."))

const optionalNumericIdStringSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null
    const trimmed = String(val).trim()
    return trimmed === "" ? null : trimmed
  })
  .refine((val) => val === null || /^[1-9]\d{0,14}$/.test(val), {
    message: "ID harus berupa angka positif yang valid.",
  })

const stringifiedIdSchema = z.union([z.string(), z.number()]).transform((val) => String(val))

const nullableStringifiedIdSchema = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform((val) => (val == null || String(val).trim() === "" ? null : String(val)))

export const approvalRequesterSchema = z.object({
  id: stringifiedIdSchema,
  employeeNumber: z.string(),
  fullName: z.string(),
  email: z.string().nullable().optional(),
  department: z.string(),
  position: z.string(),
})

export const approvalStepApproverSchema = z.object({
  id: stringifiedIdSchema,
  employeeNumber: z.string(),
  fullName: z.string(),
  department: z.string(),
  position: z.string(),
  positionLevel: z.number().int().nullable().optional(),
})

export const approverSnapshotSchema = z
  .object({
    id: nullableStringifiedIdSchema,
    userId: nullableStringifiedIdSchema,
    name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    department: z.string().nullable().optional(),
    position_title: z.string().nullable().optional(),
    level: z.number().int().nullable().optional(),
  })
  .nullable()
  .optional()

export const approvalStepSchema = z.object({
  id: stringifiedIdSchema,
  approvalRequestId: stringifiedIdSchema,
  stepOrder: z.number().int().positive(),
  approverEmployeeId: nullableStringifiedIdSchema,
  requiredRole: z.string().nullable().optional(),
  requiredPositionLevel: z.number().int().nullable().optional(),
  status: z.enum(APPROVAL_STEP_STATUSES),
  comments: z.string().nullable().optional(),
  actedAt: z.string().nullable().optional(),
  approverSnapshot: approverSnapshotSchema,
  approver: approvalStepApproverSchema.nullable().optional(),
})

export const approvalTargetSnapshotSchema = z
  .object({
    id: nullableStringifiedIdSchema,
    assetTag: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    category: z.string().nullable().optional(),
    model: z.string().nullable().optional(),
    serialNumber: z.string().nullable().optional(),
  })
  .nullable()
  .optional()

export const approvalRequesterSnapshotSchema = z
  .object({
    id: nullableStringifiedIdSchema,
    employeeNumber: z.string().nullable().optional(),
    fullName: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    department: z.string().nullable().optional(),
    position: z.string().nullable().optional(),
    positionLevel: z.number().int().nullable().optional(),
  })
  .nullable()
  .optional()

export const approvalSubmittedBySnapshotSchema = z
  .object({
    id: nullableStringifiedIdSchema,
    name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
  })
  .nullable()
  .optional()

export const approvalPayloadSnapshotSchema = z
  .object({
    requestType: z.string().nullable().optional(),
    targetId: nullableStringifiedIdSchema,
    submittedOnBehalf: z.boolean().optional(),
    requester: approvalRequesterSnapshotSchema,
    target: approvalTargetSnapshotSchema,
    submittedBy: approvalSubmittedBySnapshotSchema,
    details: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .nullable()
  .optional()

export const approvalRequestSchema = z.object({
  id: stringifiedIdSchema,
  requesterEmployeeId: stringifiedIdSchema,
  requestType: z.enum(APPROVAL_REQUEST_TYPES),
  targetId: nullableStringifiedIdSchema,
  status: z.enum(APPROVAL_REQUEST_STATUSES),
  currentStepOrder: z.number().int().positive(),
  payloadSnapshot: approvalPayloadSnapshotSchema,
  submittedAt: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  canAct: z.boolean().optional().default(false),
  canCancel: z.boolean().optional().default(false),
  canReassign: z.boolean().optional().default(false),
  requester: approvalRequesterSchema.nullable().optional(),
  steps: z.array(approvalStepSchema).optional(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export const approvalListMetaSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

export const approvalListResponseSchema = z.object({
  data: z.array(approvalRequestSchema),
  meta: approvalListMetaSchema,
})

export const laravelApprovalItemSchema = z.object({
  data: approvalRequestSchema,
})

export const laravelApprovalListSchema = approvalListResponseSchema

export const approvalCountsSchema = z.object({
  pendingMyApproval: z.number().int().nonnegative(),
  myRequestsPending: z.number().int().nonnegative(),
  allPending: z.number().int().nonnegative().nullable(),
})

export const laravelApprovalCountsSchema = z.object({
  data: approvalCountsSchema,
})

export const approvalListQuerySchema = z.object({
  tab: z.enum(APPROVAL_TABS).default("my-requests"),
  requestType: z
    .string()
    .trim()
    .transform((val) => (val === "" ? undefined : val))
    .pipe(z.enum(APPROVAL_REQUEST_TYPES).optional())
    .optional(),
  status: z
    .string()
    .trim()
    .transform((val) => (val === "" ? undefined : val))
    .pipe(z.enum(APPROVAL_REQUEST_STATUSES).optional())
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const MAX_PAYLOAD_BYTES = 4096
const MAX_PAYLOAD_KEYS = 20
const MAX_PAYLOAD_DEPTH = 2
const MAX_KEY_LENGTH = 64
const MAX_STRING_LENGTH = 500
const FORBIDDEN_PAYLOAD_KEYS = new Set(["__proto__", "constructor", "prototype"])
const PAYLOAD_KEY_REGEX = /^[A-Za-z0-9_.-]+$/

function validatePayloadNode(node: unknown, depth: number): string | null {
  if (typeof node !== "object" || node === null) {
    return "Payload harus berupa objek JSON."
  }

  const entries = Array.isArray(node)
    ? node.map((value, index) => [String(index), value] as const)
    : Object.entries(node as Record<string, unknown>)

  if (entries.length > MAX_PAYLOAD_KEYS) {
    return `Payload maksimal ${MAX_PAYLOAD_KEYS} entri per level.`
  }

  for (const [key, value] of entries) {
    if (!Array.isArray(node)) {
      if (!key || key.length > MAX_KEY_LENGTH || !PAYLOAD_KEY_REGEX.test(key)) {
        return "Payload mengandung key yang tidak valid."
      }
      if (FORBIDDEN_PAYLOAD_KEYS.has(key.toLowerCase())) {
        return "Payload mengandung key yang dilarang."
      }
    }

    if (value === null || typeof value === "boolean") {
      continue
    }

    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        return "Payload tidak boleh mengandung angka non-finite."
      }
      continue
    }

    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        return `Nilai teks di payload maksimal ${MAX_STRING_LENGTH} karakter.`
      }
      continue
    }

    if (typeof value === "object") {
      if (depth >= MAX_PAYLOAD_DEPTH) {
        return `Kedalaman objek payload maksimal ${MAX_PAYLOAD_DEPTH} level.`
      }
      const nestedError = validatePayloadNode(value, depth + 1)
      if (nestedError) {
        return nestedError
      }
      continue
    }

    return "Payload hanya boleh berisi nilai skalar atau objek/array datar."
  }

  return null
}

const approvalPayloadSchema = z
  .unknown()
  .nullable()
  .optional()
  .transform((value) => {
    if (value === null || value === undefined) return value
    return value as Record<string, unknown>
  })
  .superRefine((value, ctx) => {
    if (value === null || value === undefined) return
    if (typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: "custom", message: "Payload harus berupa objek JSON." })
      return
    }

    let encoded: string
    try {
      encoded = JSON.stringify(value)
    } catch {
      ctx.addIssue({ code: "custom", message: "Payload harus berupa JSON yang valid." })
      return
    }

    if (new TextEncoder().encode(encoded).byteLength > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: `Ukuran payload maksimal ${MAX_PAYLOAD_BYTES} byte.`,
      })
      return
    }

    const nodeError = validatePayloadNode(value, 1)
    if (nodeError) {
      ctx.addIssue({ code: "custom", message: nodeError })
    }
  })

export const submitApprovalRequestSchema = z
  .object({
    requestType: z.enum(APPROVAL_REQUEST_TYPES, {
      error: "Tipe pengajuan wajib dipilih.",
    }),
    requesterEmployeeId: optionalNumericIdStringSchema.optional(),
    targetId: optionalNumericIdStringSchema.optional(),
    payload: approvalPayloadSchema,
    reason: z
      .string()
      .optional()
      .nullable()
      .transform((val) => {
        if (val == null) return null
        const clean = sanitizeText(val)
        return clean === "" ? null : clean
      })
      .refine((val) => val === null || val.length <= 1000, {
        message: "Alasan maksimal 1000 karakter.",
      }),
    notes: z
      .string()
      .optional()
      .nullable()
      .transform((val) => {
        if (val == null) return null
        const clean = sanitizeText(val)
        return clean === "" ? null : clean
      })
      .refine((val) => val === null || val.length <= 1000, {
        message: "Catatan maksimal 1000 karakter.",
      }),
  })
  .superRefine((data, ctx) => {
    if (
      (data.requestType === "asset_assignment" || data.requestType === "asset_return") &&
      !data.targetId
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["targetId"],
        message: "Pilih aset target untuk pengajuan ini.",
      })
    }
  })

export const approvalActionSchema = z
  .object({
    action: z.enum(["approve", "reject"], {
      error: "Aksi approval tidak valid.",
    }),
    comments: z
      .string()
      .optional()
      .nullable()
      .transform((val) => {
        if (val == null) return null
        const clean = sanitizeText(val)
        return clean === "" ? null : clean
      })
      .refine((val) => val === null || val.length <= 1000, {
        message: "Catatan maksimal 1000 karakter.",
      }),
  })
  .superRefine((data, ctx) => {
    if (data.action === "reject" && !data.comments) {
      ctx.addIssue({
        code: "custom",
        path: ["comments"],
        message: "Catatan wajib diisi saat menolak pengajuan.",
      })
    }
  })

export const cancelApprovalSchema = z.object({
  reason: z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (val == null) return null
      const clean = sanitizeText(val)
      return clean === "" ? null : clean
    })
    .refine((val) => val === null || val.length <= 1000, {
      message: "Alasan pembatalan maksimal 1000 karakter.",
    }),
})

export const reassignApprovalSchema = z.object({
  approverEmployeeId: numericIdStringSchema,
  stepOrder: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null
      return Number(val)
    })
    .refine((val) => val === null || (Number.isInteger(val) && val >= 1 && val <= 50), {
      message: "Urutan langkah harus berupa angka bulat antara 1 dan 50.",
    })
    .optional(),
  reason: z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (val == null) return null
      const clean = sanitizeText(val)
      return clean === "" ? null : clean
    })
    .refine((val) => val === null || val.length <= 1000, {
      message: "Alasan reassign maksimal 1000 karakter.",
    }),
})

export const approvalChainSchema = z.object({
  id: stringifiedIdSchema,
  name: z.string(),
  requestType: z.enum(APPROVAL_REQUEST_TYPES),
  stepOrder: z.number().int().positive(),
  requiredPositionLevel: z.number().int().min(1).max(4).nullable(),
  requiredRole: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export const laravelApprovalChainItemSchema = z.object({
  data: approvalChainSchema,
})

export const laravelApprovalChainListSchema = z.object({
  data: z.array(approvalChainSchema),
})

export const approvalChainListQuerySchema = z.object({
  requestType: z
    .string()
    .trim()
    .transform((val) => (val === "" ? undefined : val))
    .pipe(z.enum(APPROVAL_REQUEST_TYPES).optional())
    .optional(),
  isActive: z
    .string()
    .trim()
    .transform((val) => {
      if (val === "") return undefined
      if (val === "true" || val === "1") return true
      if (val === "false" || val === "0") return false
      return val
    })
    .pipe(z.boolean().optional())
    .optional(),
})

const optionalPositionLevelSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null
    return Number(val)
  })
  .refine((val) => val === null || (Number.isInteger(val) && val >= 1 && val <= 4), {
    message: "Level posisi harus antara 1 sampai 4.",
  })

const optionalRoleSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null
    const trimmed = val.trim()
    return trimmed === "" ? null : trimmed
  })
  .refine((val) => val === null || (APPROVAL_ROLE_OPTIONS as readonly string[]).includes(val), {
    message: "Role yang dipilih tidak valid.",
  })

const optionalStepOrderSchema = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === "") return null
    return Number(val)
  })
  .refine((val) => val === null || (Number.isInteger(val) && val >= 1 && val <= 50), {
    message: "Urutan langkah harus antara 1 sampai 50.",
  })

export const approvalChainFormSchema = z
  .object({
    name: z
      .string()
      .transform(sanitizeText)
      .refine((val) => val.length >= 2, { message: "Nama langkah minimal 2 karakter." })
      .refine((val) => val.length <= 100, { message: "Nama langkah maksimal 100 karakter." }),
    requestType: z.enum(APPROVAL_REQUEST_TYPES, {
      error: "Tipe pengajuan wajib dipilih.",
    }),
    stepOrder: optionalStepOrderSchema.optional(),
    requiredPositionLevel: optionalPositionLevelSchema.optional(),
    requiredRole: optionalRoleSchema.optional(),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.requiredPositionLevel == null && !data.requiredRole) {
      ctx.addIssue({
        code: "custom",
        path: ["requiredRole"],
        message: "Pilih minimal Required Role atau Required Position Level.",
      })
    }
  })

export const patchApprovalChainSchema = z
  .object({
    name: z
      .string()
      .transform(sanitizeText)
      .refine((val) => val.length >= 2, { message: "Nama langkah minimal 2 karakter." })
      .refine((val) => val.length <= 100, { message: "Nama langkah maksimal 100 karakter." })
      .optional(),
    requestType: z.enum(APPROVAL_REQUEST_TYPES).optional(),
    stepOrder: optionalStepOrderSchema
      .refine((val) => val !== null, { message: "Urutan langkah tidak boleh kosong." })
      .optional(),
    requiredPositionLevel: optionalPositionLevelSchema.optional(),
    requiredRole: optionalRoleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diperbarui.",
  })

export const reorderApprovalChainsSchema = z.object({
  requestType: z.enum(APPROVAL_REQUEST_TYPES, {
    error: "Tipe pengajuan wajib dipilih.",
  }),
  orderedIds: z
    .array(
      z
        .union([z.number(), z.string()])
        .transform((val) => (typeof val === "string" ? Number(val.trim()) : val))
        .refine((val) => Number.isInteger(val) && val > 0, {
          message: "ID langkah harus berupa bilangan bulat positif.",
        }),
    )
    .min(1, "Urutan langkah minimal berisi 1 item.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Daftar urutan langkah tidak boleh mengandung duplikat.",
    }),
})

export type ApprovalRequester = z.infer<typeof approvalRequesterSchema>
export type ApprovalStepApprover = z.infer<typeof approvalStepApproverSchema>
export type ApproverSnapshot = z.infer<typeof approverSnapshotSchema>
export type ApprovalStep = z.infer<typeof approvalStepSchema>
export type ApprovalPayloadSnapshot = z.infer<typeof approvalPayloadSnapshotSchema>
export type ApprovalRequest = z.infer<typeof approvalRequestSchema>
export type ApprovalListMeta = z.infer<typeof approvalListMetaSchema>
export type ApprovalListResponse = z.infer<typeof approvalListResponseSchema>
export type ApprovalListInputQuery = z.input<typeof approvalListQuerySchema>
export type ApprovalListQuery = z.output<typeof approvalListQuerySchema>
export type ApprovalCounts = z.infer<typeof approvalCountsSchema>
export type SubmitApprovalRequestInput = z.input<typeof submitApprovalRequestSchema>
export type SubmitApprovalRequestValues = z.output<typeof submitApprovalRequestSchema>
export type ApprovalActionInput = z.input<typeof approvalActionSchema>
export type ApprovalActionValues = z.output<typeof approvalActionSchema>
export type CancelApprovalInput = z.input<typeof cancelApprovalSchema>
export type CancelApprovalValues = z.output<typeof cancelApprovalSchema>
export type ReassignApprovalInput = z.input<typeof reassignApprovalSchema>
export type ReassignApprovalValues = z.output<typeof reassignApprovalSchema>
export type ApprovalChain = z.infer<typeof approvalChainSchema>
export type ApprovalChainListInputQuery = z.input<typeof approvalChainListQuerySchema>
export type ApprovalChainListQuery = z.output<typeof approvalChainListQuerySchema>
export type ApprovalChainFormInput = z.input<typeof approvalChainFormSchema>
export type ApprovalChainFormValues = z.output<typeof approvalChainFormSchema>
export type PatchApprovalChainInput = z.input<typeof patchApprovalChainSchema>
export type PatchApprovalChainValues = z.output<typeof patchApprovalChainSchema>
export type ReorderApprovalChainsInput = z.input<typeof reorderApprovalChainsSchema>
export type ReorderApprovalChainsValues = z.output<typeof reorderApprovalChainsSchema>
