import { z } from "zod"
import { authUserSchema } from "@/features/auth/schema/auth.schema"

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 31 || code === 127) {
      return true
    }
  }
  return false
}

export const assignedAssetSummarySchema = z.object({
  id: z.union([z.string(), z.number()]).transform((val) => String(val)),
  assetTag: z.string(),
  name: z.string(),
  category: z.string(),
  model: z.string(),
  serialNumber: z.string(),
  status: z.string(),
  assignedAt: z.string().nullable().optional(),
})

export type AssignedAssetSummary = z.infer<typeof assignedAssetSummarySchema>

export const profileEmployeeSchema = z.object({
  id: z.union([z.string(), z.number()]).transform((val) => String(val)),
  employeeNumber: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().nullable().optional(),
  department: z.string(),
  position: z.string(),
  project: z
    .object({
      id: z.union([z.string(), z.number()]).transform((val) => String(val)),
      projectCode: z.string(),
      name: z.string(),
    })
    .nullable()
    .optional(),
  status: z.string(),
  hireDate: z.string(),
  isManager: z.boolean(),
  manager: z
    .object({
      id: z.union([z.string(), z.number()]).transform((val) => String(val)),
      employeeNumber: z.string(),
      fullName: z.string(),
    })
    .nullable()
    .optional(),
  assignedAssets: z.array(assignedAssetSummarySchema).default([]),
})

export type ProfileEmployee = z.infer<typeof profileEmployeeSchema>

export const profileUserWithEmployeeSchema = authUserSchema.extend({
  employee: profileEmployeeSchema.nullable().optional(),
})

export const laravelProfileUpstreamSchema = z.object({
  data: profileUserWithEmployeeSchema,
  meta: z
    .object({
      expiresAt: z.string().nullable().optional(),
      idleTimeoutMinutes: z.number().int().nonnegative().nullable().optional(),
    })
    .optional(),
})

export const profileResponseSchema = z.object({
  user: authUserSchema,
  employee: profileEmployeeSchema.nullable(),
})

export type ProfileResponse = z.infer<typeof profileResponseSchema>

export const updateProfileSchema = z.object({
  name: z
    .string({ error: "Nama wajib diisi." })
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(255, "Nama maksimal 255 karakter.")
    .refine(
      (val) => !val.includes("<") && !val.includes(">") && !hasControlChars(val),
      "Nama tidak boleh mengandung tag HTML atau karakter kontrol.",
    ),
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Password saat ini wajib diisi." })
      .min(1, "Password saat ini wajib diisi.")
      .max(128, "Password maksimal 128 karakter."),
    newPassword: z
      .string({ error: "Password baru wajib diisi." })
      .min(8, "Password baru minimal 8 karakter.")
      .max(128, "Password baru maksimal 128 karakter.")
      .regex(/[a-z]/, "Password baru harus mengandung huruf kecil.")
      .regex(/[A-Z]/, "Password baru harus mengandung huruf besar.")
      .regex(/[0-9]/, "Password baru harus mengandung angka.")
      .regex(/[^A-Za-z0-9]/, "Password baru harus mengandung simbol."),
    newPasswordConfirmation: z
      .string({ error: "Konfirmasi password baru wajib diisi." })
      .min(1, "Konfirmasi password baru wajib diisi.")
      .max(128, "Password maksimal 128 karakter."),
  })
  .superRefine((data, ctx) => {
    if (data.currentPassword && data.newPassword && data.currentPassword === data.newPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["newPassword"],
        message: "Password baru harus berbeda dari password saat ini.",
      })
    }
    if (data.newPassword && data.newPasswordConfirmation !== data.newPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["newPasswordConfirmation"],
        message: "Konfirmasi password baru tidak cocok.",
      })
    }
  })

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>

export const sessionTokenSchema = z.object({
  id: z.union([z.string(), z.number()]).transform((val) => String(val)),
  name: z.string(),
  isCurrent: z.boolean(),
  abilities: z.array(z.string()).default(["*"]),
  lastUsedAt: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
})

export type SessionToken = z.infer<typeof sessionTokenSchema>

export const laravelTokensListSchema = z.object({
  data: z.array(sessionTokenSchema),
})

export const tokensListResponseSchema = z.object({
  data: z.array(sessionTokenSchema),
})

export type TokensListResponse = z.infer<typeof tokensListResponseSchema>

export const laravelChangePasswordSchema = z.object({
  message: z.string(),
  meta: z
    .object({
      revokedSessionsCount: z.number().int().nonnegative().default(0),
    })
    .optional(),
})

export const changePasswordResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  revokedSessionsCount: z.number().int().nonnegative(),
})

export type ChangePasswordResponse = z.infer<typeof changePasswordResponseSchema>

export const laravelRevokeTokenSchema = z.object({
  message: z.string(),
  meta: z.object({
    revokedTokenId: z.string(),
    revokedCurrent: z.boolean(),
  }),
})

export const revokeTokenResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  revokedTokenId: z.string(),
  revokedCurrent: z.boolean(),
})

export type RevokeTokenResponse = z.infer<typeof revokeTokenResponseSchema>

export const laravelLogoutAllSchema = z.object({
  message: z.string(),
})

export const logoutAllResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
})

export type LogoutAllResponse = z.infer<typeof logoutAllResponseSchema>

export const tokenIdParamSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,14}$/, "ID sesi tidak valid.")
