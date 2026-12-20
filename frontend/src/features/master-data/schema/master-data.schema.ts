import { z } from "zod"
import { isValidCalendarDate } from "@/lib/date"

export const stringifiedIdSchema = z.union([z.string(), z.number()]).transform((val) => String(val))

export const numericIdStringSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .pipe(z.string().regex(/^[1-9]\d{0,14}$/, "ID harus berupa angka positif yang valid."))

export const optionalNumericIdParamSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,14}$/, "ID harus berupa angka positif yang valid.")
  .optional()

export const nullableNumericIdStringSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null
    const trimmed = String(val).trim()
    return trimmed === "" ? null : trimmed
  })
  .refine((val) => val === null || /^[1-9]\d{0,14}$/.test(val), {
    message: "ID harus berupa angka positif yang valid.",
  })

export const laravelPaginatorMetaSchema = z.object({
  current_page: z.number().int().min(1),
  last_page: z.number().int().min(1),
  per_page: z.number().int().min(1),
  total: z.number().int().nonnegative(),
})

export const normalizedPaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

export type NormalizedPaginationMeta = z.infer<typeof normalizedPaginationMetaSchema>

export function normalizeLaravelPagination(
  meta: z.infer<typeof laravelPaginatorMetaSchema>,
): NormalizedPaginationMeta {
  return {
    page: meta.current_page,
    pageSize: meta.per_page,
    total: meta.total,
    totalPages: meta.total === 0 ? 0 : meta.last_page,
  }
}

export const POSITION_LEVEL_OPTIONS = [
  { value: 1, label: "Level 1 — Staff / IC" },
  { value: 2, label: "Level 2 — Lead / Supervisor" },
  { value: 3, label: "Level 3 — Manager" },
  { value: 4, label: "Level 4 — Head / Executive" },
] as const

export const POSITION_LEVEL_LABELS: Record<number, string> = {
  1: "Level 1 — Staff / IC",
  2: "Level 2 — Lead / Supervisor",
  3: "Level 3 — Manager",
  4: "Level 4 — Head / Executive",
}

export const PROJECT_STATUSES = ["planning", "active", "on_hold", "completed"] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export const PROJECT_STATUS_OPTIONS = [
  { value: "planning", label: "Perencanaan" },
  { value: "active", label: "Aktif" },
  { value: "on_hold", label: "Ditunda" },
  { value: "completed", label: "Selesai" },
] as const

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Perencanaan",
  active: "Aktif",
  on_hold: "Ditunda",
  completed: "Selesai",
}

export const PROJECT_SORT_FIELDS = ["projectCode", "name", "startDate"] as const
export type ProjectSortField = (typeof PROJECT_SORT_FIELDS)[number]

// ── Departments ──────────────────────────────────────────────────────────────

export const departmentSchema = z.object({
  id: stringifiedIdSchema,
  name: z.string(),
  code: z.string(),
  positionsCount: z.number().int().nonnegative().optional(),
  projectsCount: z.number().int().nonnegative().optional(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export type Department = z.infer<typeof departmentSchema>

export const departmentListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
})

export type DepartmentListQuery = z.infer<typeof departmentListQuerySchema>
export type DepartmentListInputQuery = z.input<typeof departmentListQuerySchema>

export interface DepartmentFormValidationMessages {
  departmentNameRequired: string
  departmentNameMax: string
  departmentCodeRequired: string
  departmentCodeMax: string
}

const DEFAULT_DEPARTMENT_FORM_MESSAGES: DepartmentFormValidationMessages = {
  departmentNameRequired: "Nama departemen wajib diisi",
  departmentNameMax: "Nama departemen maksimal 255 karakter",
  departmentCodeRequired: "Kode departemen wajib diisi",
  departmentCodeMax: "Kode departemen maksimal 20 karakter",
}

export function createDepartmentFormSchema(messages?: Partial<DepartmentFormValidationMessages>) {
  const m = { ...DEFAULT_DEPARTMENT_FORM_MESSAGES, ...messages }
  return z.object({
    name: z.string().trim().min(1, m.departmentNameRequired).max(255, m.departmentNameMax),
    code: z
      .string()
      .trim()
      .min(1, m.departmentCodeRequired)
      .max(20, m.departmentCodeMax)
      .transform((val) => val.toUpperCase()),
  })
}

export const departmentFormSchema = createDepartmentFormSchema()

export type DepartmentFormValues = z.infer<typeof departmentFormSchema>
export type DepartmentFormInput = z.input<typeof departmentFormSchema>

export const laravelDepartmentItemSchema = z.object({ data: departmentSchema })
export const laravelDepartmentListSchema = z.object({
  data: z.array(departmentSchema),
  meta: laravelPaginatorMetaSchema,
})

export const departmentListResponseSchema = z.object({
  data: z.array(departmentSchema),
  meta: normalizedPaginationMetaSchema,
})
export type DepartmentListResponse = z.infer<typeof departmentListResponseSchema>

// ── Positions ────────────────────────────────────────────────────────────────

export const positionSchema = z.object({
  id: stringifiedIdSchema,
  departmentId: stringifiedIdSchema,
  title: z.string(),
  level: z.number().int().min(1).max(4),
  department: departmentSchema.nullable().optional(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export type Position = z.infer<typeof positionSchema>

export const positionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  departmentId: optionalNumericIdParamSchema,
  level: z.coerce.number().int().min(1).max(4).optional(),
})

export type PositionListQuery = z.infer<typeof positionListQuerySchema>
export type PositionListInputQuery = z.input<typeof positionListQuerySchema>

export interface PositionFormValidationMessages {
  positiveId: string
  positionTitleRequired: string
  positionTitleMax: string
  positionLevelRequired: string
  positionLevelInt: string
  positionLevelMin: string
  positionLevelMax: string
}

const DEFAULT_POSITION_FORM_MESSAGES: PositionFormValidationMessages = {
  positiveId: "ID harus berupa angka positif yang valid.",
  positionTitleRequired: "Judul posisi wajib diisi",
  positionTitleMax: "Judul posisi maksimal 255 karakter",
  positionLevelRequired: "Level posisi wajib dipilih",
  positionLevelInt: "Level posisi harus berupa bilangan bulat",
  positionLevelMin: "Level minimal 1",
  positionLevelMax: "Level maksimal 4",
}

export function createPositionFormSchema(messages?: Partial<PositionFormValidationMessages>) {
  const m = { ...DEFAULT_POSITION_FORM_MESSAGES, ...messages }
  return z.object({
    departmentId: z
      .union([z.string(), z.number()])
      .transform((val) => String(val).trim())
      .pipe(z.string().regex(/^[1-9]\d{0,14}$/, m.positiveId)),
    title: z.string().trim().min(1, m.positionTitleRequired).max(255, m.positionTitleMax),
    level: z.coerce
      .number({ error: m.positionLevelRequired })
      .int(m.positionLevelInt)
      .min(1, m.positionLevelMin)
      .max(4, m.positionLevelMax),
  })
}

export const positionFormSchema = createPositionFormSchema()

export type PositionFormValues = z.infer<typeof positionFormSchema>
export type PositionFormInput = z.input<typeof positionFormSchema>

export const laravelPositionItemSchema = z.object({ data: positionSchema })
export const laravelPositionListSchema = z.object({
  data: z.array(positionSchema),
  meta: laravelPaginatorMetaSchema,
})

export const positionListResponseSchema = z.object({
  data: z.array(positionSchema),
  meta: normalizedPaginationMetaSchema,
})
export type PositionListResponse = z.infer<typeof positionListResponseSchema>

// ── Projects ─────────────────────────────────────────────────────────────────

export const projectSchema = z.object({
  id: stringifiedIdSchema,
  projectCode: z.string(),
  name: z.string(),
  departmentId: stringifiedIdSchema,
  status: z.enum(PROJECT_STATUSES),
  startDate: z.string(),
  department: departmentSchema.nullable().optional(),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export type Project = z.infer<typeof projectSchema>

export const projectListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  departmentId: optionalNumericIdParamSchema,
  status: z.enum(PROJECT_STATUSES).optional(),
  sortBy: z.enum(PROJECT_SORT_FIELDS).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
})

export type ProjectListQuery = z.infer<typeof projectListQuerySchema>
export type ProjectListInputQuery = z.input<typeof projectListQuerySchema>

export interface ProjectFormValidationMessages {
  projectCodeRequired: string
  projectCodeMax: string
  projectNameRequired: string
  projectNameMax: string
  positiveId: string
  projectStatusRequired: string
  startDateRequired: string
  dateFormat: string
  startDateInvalid: string
}

const DEFAULT_PROJECT_FORM_MESSAGES: ProjectFormValidationMessages = {
  projectCodeRequired: "Kode proyek wajib diisi",
  projectCodeMax: "Kode proyek maksimal 30 karakter",
  projectNameRequired: "Nama proyek wajib diisi",
  projectNameMax: "Nama proyek maksimal 255 karakter",
  positiveId: "ID harus berupa angka positif yang valid.",
  projectStatusRequired: "Status proyek wajib dipilih",
  startDateRequired: "Tanggal mulai wajib diisi",
  dateFormat: "Format tanggal harus YYYY-MM-DD",
  startDateInvalid: "Tanggal mulai tidak valid",
}

export function createProjectFormSchema(messages?: Partial<ProjectFormValidationMessages>) {
  const m = { ...DEFAULT_PROJECT_FORM_MESSAGES, ...messages }
  return z.object({
    projectCode: z
      .string()
      .trim()
      .min(1, m.projectCodeRequired)
      .max(30, m.projectCodeMax)
      .transform((val) => val.toUpperCase()),
    name: z.string().trim().min(1, m.projectNameRequired).max(255, m.projectNameMax),
    departmentId: z
      .union([z.string(), z.number()])
      .transform((val) => String(val).trim())
      .pipe(z.string().regex(/^[1-9]\d{0,14}$/, m.positiveId)),
    status: z.enum(PROJECT_STATUSES, { error: m.projectStatusRequired }).default("planning"),
    startDate: z
      .string()
      .trim()
      .min(1, m.startDateRequired)
      .regex(/^\d{4}-\d{2}-\d{2}$/, m.dateFormat)
      .refine(isValidCalendarDate, m.startDateInvalid),
  })
}

export const projectFormSchema = createProjectFormSchema()

export type ProjectFormValues = z.infer<typeof projectFormSchema>
export type ProjectFormInput = z.input<typeof projectFormSchema>

export const laravelProjectItemSchema = z.object({ data: projectSchema })
export const laravelProjectListSchema = z.object({
  data: z.array(projectSchema),
  meta: laravelPaginatorMetaSchema,
})

export const projectListResponseSchema = z.object({
  data: z.array(projectSchema),
  meta: normalizedPaginationMetaSchema,
})
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>

export const deleteMasterDataResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
})
export type DeleteMasterDataResponse = z.infer<typeof deleteMasterDataResponseSchema>
