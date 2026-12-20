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

export interface UserFormValidationMessages {
  nameRequired: string
  nameMax: string
  emailRequired: string
  emailInvalid: string
  emailMax: string
  passwordMin: string
  passwordMax: string
  passwordLower: string
  passwordUpper: string
  passwordDigit: string
  passwordSymbol: string
  roleRequired: string
}

const DEFAULT_USER_FORM_MESSAGES: UserFormValidationMessages = {
  nameRequired: "Nama wajib diisi",
  nameMax: "Nama maksimal 255 karakter",
  emailRequired: "Email wajib diisi",
  emailInvalid: "Format email tidak valid",
  emailMax: "Email maksimal 255 karakter",
  passwordMin: "Password minimal 8 karakter",
  passwordMax: "Password maksimal 128 karakter",
  passwordLower: "Password wajib mengandung huruf kecil",
  passwordUpper: "Password wajib mengandung huruf besar",
  passwordDigit: "Password wajib mengandung angka",
  passwordSymbol: "Password wajib mengandung simbol",
  roleRequired: "Role wajib dipilih",
}

export function createUserCreateSchema(messages?: Partial<UserFormValidationMessages>) {
  const m = { ...DEFAULT_USER_FORM_MESSAGES, ...messages }
  return z.object({
    name: z.string().trim().min(1, m.nameRequired).max(255, m.nameMax),
    email: z
      .string()
      .trim()
      .min(1, m.emailRequired)
      .email(m.emailInvalid)
      .max(255, m.emailMax)
      .transform((val) => val.toLowerCase()),
    password: z
      .string()
      .min(8, m.passwordMin)
      .max(128, m.passwordMax)
      .regex(/[a-z]/, m.passwordLower)
      .regex(/[A-Z]/, m.passwordUpper)
      .regex(/\d/, m.passwordDigit)
      .regex(/[^A-Za-z0-9]/, m.passwordSymbol),
    role: z.enum(MANAGED_USER_ROLES, { error: m.roleRequired }),
    isActive: z.boolean().default(true),
    employeeId: nullableNumericIdStringSchema,
  })
}

export const userCreateSchema = createUserCreateSchema()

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

export function createUserEditFormSchema(messages?: Partial<UserFormValidationMessages>) {
  const m = { ...DEFAULT_USER_FORM_MESSAGES, ...messages }
  return z.object({
    name: z.string().trim().min(1, m.nameRequired).max(255, m.nameMax),
    email: z
      .string()
      .trim()
      .min(1, m.emailRequired)
      .email(m.emailInvalid)
      .max(255, m.emailMax)
      .transform((val) => val.toLowerCase()),
    isActive: z.boolean(),
    employeeId: nullableNumericIdStringSchema,
  })
}

export const userEditFormSchema = createUserEditFormSchema()

export type UserEditFormValues = z.infer<typeof userEditFormSchema>
export type UserEditFormInput = z.input<typeof userEditFormSchema>

export function createUserRoleUpdateSchema(messages?: Partial<UserFormValidationMessages>) {
  const m = { ...DEFAULT_USER_FORM_MESSAGES, ...messages }
  return z.object({
    role: z.enum(MANAGED_USER_ROLES, { error: m.roleRequired }),
  })
}

export const userRoleUpdateSchema = createUserRoleUpdateSchema()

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
