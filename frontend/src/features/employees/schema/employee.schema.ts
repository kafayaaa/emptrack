import { z } from "zod"

export const employeeProjectSummarySchema = z.object({
  id: z.string(),
  projectCode: z.string(),
  name: z.string(),
})

export const employeeManagerSummarySchema = z.object({
  id: z.string(),
  employeeNumber: z.string(),
  fullName: z.string(),
})

export type EmployeeProjectSummary = z.infer<typeof employeeProjectSummarySchema>
export type EmployeeManagerSummary = z.infer<typeof employeeManagerSummarySchema>

// Bentuk 1 employee sesuai EmployeeResource dari Laravel API v1.
// Dipakai untuk memvalidasi response upstream DAN menurunkan tipe TypeScript.
export const employeeSchema = z.object({
  id: z.string(),
  employeeNumber: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  department: z.string(),
  position: z.string(),
  status: z.string(),
  hireDate: z.string(),
  isManager: z.boolean(),
  managerId: z.string().nullable(), // manager teratas bernilai null
  projectId: z.string().nullable(),
  project: employeeProjectSummarySchema.nullable().optional(),
  manager: employeeManagerSummarySchema.nullable().optional(),
})

// Kolom yang BOLEH dipakai untuk sorting (whitelist).
export const EMPLOYEE_SORT_FIELDS = [
  "employeeNumber",
  "fullName",
  "department",
  "position",
  "status",
  "hireDate",
] as const

export type EmployeeSortField = (typeof EMPLOYEE_SORT_FIELDS)[number]

// Kontrak query string dari browser ke /api/employees.
export const employeeListQuerySchema = z.object({
  // z.coerce mengubah string "2" dari URL menjadi number 2
  page: z.coerce.number().int().min(1).default(1),
  // max(100) mencegah client meminta pageSize=100000
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  sortBy: z.enum(EMPLOYEE_SORT_FIELDS).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  // filter
  department: z.string().trim().min(1).max(50).optional(),
  position: z.string().trim().min(1).max(50).optional(),
  status: z.string().trim().min(1).max(50).optional(),
  projectId: z
    .string()
    .trim()
    .regex(/^\d+$/, "projectId hanya boleh berisi angka")
    .max(20, "projectId maksimal 20 digit")
    .optional(),
  isManager: z.enum(["true", "false"]).optional(),
})

// Bentuk response pagination dari Laravel API (/api/v1/employees).
export const paginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})

export const laravelEmployeeListSchema = z.object({
  data: z.array(employeeSchema),
  meta: paginationMetaSchema,
})

export const laravelEmployeeItemSchema = z.object({
  data: employeeSchema,
})

export const laravelCheckEmailSchema = z.object({
  isUnique: z.boolean(),
})

// Bentuk response mentah json-server v1 (dipertahankan untuk kompatibilitas tipe legacy jika diperlukan).
export const jsonServerEmployeeListSchema = z.object({
  items: z.number().int().nonnegative(), // total seluruh data
  pages: z.number().int().nonnegative(), // total halaman
  data: z.array(employeeSchema),
})

export type Employee = z.infer<typeof employeeSchema>
export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>
export type EmployeeListInputQuery = z.input<typeof employeeListQuerySchema>

// Kontrak response yang diterima frontend.
export type EmployeeListResponse = {
  data: Employee[]
  meta: { page: number; pageSize: number; total: number; totalPages: number }
}
