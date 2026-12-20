import { z } from "zod"
import { ROLE_NAMES } from "@/features/auth/lib/rbac"
import {
  laravelPaginatorMetaSchema,
  normalizedPaginationMetaSchema,
  nullableNumericIdStringSchema,
  stringifiedIdSchema,
} from "@/features/master-data/schema/master-data.schema"

export const MANAGED_USER_ROLES = [
  ROLE_NAMES.SuperAdmin,
  ROLE_NAMES.HrStaff,
  ROLE_NAMES.InventoryStaff,
  ROLE_NAMES.Manager,
  ROLE_NAMES.Employee,
] as const

export type ManagedUserRole = (typeof MANAGED_USER_ROLES)[number]

export const managedUserEmployeeSummarySchema = z.object({
  id: stringifiedIdSchema,
  employeeNumber: z.string(),
  fullName: z.string(),
})

export type ManagedUserEmployeeSummary = z.infer<typeof managedUserEmployeeSummarySchema>

export const managedUserSchema = z.object({
  id: stringifiedIdSchema,
  name: z.string(),
  email: z.string().email(),
  isActive: z.boolean(),
  employeeId: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform((val) => (val == null ? null : String(val))),
  employee: managedUserEmployeeSummarySchema.nullable().optional(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export type ManagedUser = z.infer<typeof managedUserSchema>

export const userListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().min(1).max(100).optional(),
  role: z.enum(MANAGED_USER_ROLES).optional(),
  isActive: z.enum(["true", "false"]).optional(),
})

export type UserListQuery = z.infer<typeof userListQuerySchema>
export type UserListInputQuery = z.input<typeof userListQuerySchema>

export const userCreateSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(255, "Nama maksimal 255 karakter"),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter")
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(128, "Password maksimal 128 karakter")
    .regex(/[a-z]/, "Password wajib mengandung huruf kecil")
    .regex(/[A-Z]/, "Password wajib mengandung huruf besar")
    .regex(/\d/, "Password wajib mengandung angka")
    .regex(/[^A-Za-z0-9]/, "Password wajib mengandung simbol"),
  role: z.enum(MANAGED_USER_ROLES, { error: "Role wajib dipilih" }),
  isActive: z.boolean().default(true),
  employeeId: nullableNumericIdStringSchema,
})

export type UserCreateValues = z.infer<typeof userCreateSchema>
export type UserCreateInput = z.input<typeof userCreateSchema>

export const userUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi")
    .max(255, "Nama maksimal 255 karakter")
    .optional(),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter")
    .transform((val) => val.toLowerCase())
    .optional(),
  isActive: z.boolean().optional(),
  employeeId: nullableNumericIdStringSchema.optional(),
})

export type UserUpdateValues = z.infer<typeof userUpdateSchema>
export type UserUpdateInput = z.input<typeof userUpdateSchema>

export const userEditFormSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(255, "Nama maksimal 255 karakter"),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter")
    .transform((val) => val.toLowerCase()),
  isActive: z.boolean(),
  employeeId: nullableNumericIdStringSchema,
})

export type UserEditFormValues = z.infer<typeof userEditFormSchema>
export type UserEditFormInput = z.input<typeof userEditFormSchema>

export const userRoleUpdateSchema = z.object({
  role: z.enum(MANAGED_USER_ROLES, { error: "Role wajib dipilih" }),
})

export type UserRoleUpdateValues = z.infer<typeof userRoleUpdateSchema>

export const laravelUserItemSchema = z.object({ data: managedUserSchema })
export const laravelUserListSchema = z.object({
  data: z.array(managedUserSchema),
  meta: laravelPaginatorMetaSchema,
})

export const userListResponseSchema = z.object({
  data: z.array(managedUserSchema),
  meta: normalizedPaginationMetaSchema,
})
export type UserListResponse = z.infer<typeof userListResponseSchema>
