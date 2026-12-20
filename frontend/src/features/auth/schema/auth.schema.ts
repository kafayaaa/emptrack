import { z } from "zod"

export interface LoginSchemaMessages {
  emailRequired: string
  emailInvalid: string
  passwordRequired: string
}

const DEFAULT_LOGIN_MESSAGES: LoginSchemaMessages = {
  emailRequired: "Email wajib diisi",
  emailInvalid: "Format email tidak valid",
  passwordRequired: "Password wajib diisi",
}

export function createLoginCredentialsSchema(
  messages: LoginSchemaMessages = DEFAULT_LOGIN_MESSAGES,
) {
  return z.object({
    email: z.string().trim().min(1, messages.emailRequired).email(messages.emailInvalid),
    password: z.string().min(1, messages.passwordRequired).max(255),
  })
}

export const loginCredentialsSchema = createLoginCredentialsSchema()

export type LoginCredentials = z.infer<typeof loginCredentialsSchema>

export const authUserSchema = z.object({
  id: z.union([z.string(), z.number()]).transform((val) => String(val)),
  name: z.string(),
  email: z.string().email(),
  isActive: z.boolean(),
  employeeId: z
    .union([z.string(), z.number()])
    .nullable()
    .optional()
    .transform((val) => (val == null ? null : String(val))),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  createdAt: z.string().nullable().optional(),
  updatedAt: z.string().nullable().optional(),
})

export type AuthUser = z.infer<typeof authUserSchema>

export const laravelLoginUpstreamSchema = z.object({
  data: z.object({
    token: z.string().min(1),
    tokenType: z.string().default("Bearer"),
    expiresAt: z.string().nullable().optional(),
    idleTimeoutMinutes: z.number().int().nonnegative().nullable().optional(),
    user: authUserSchema,
  }),
})

export const laravelMeUpstreamSchema = z.object({
  data: authUserSchema,
  meta: z
    .object({
      expiresAt: z.string().nullable().optional(),
      idleTimeoutMinutes: z.number().int().nonnegative().nullable().optional(),
    })
    .optional(),
})

export const authSessionResponseSchema = z.object({
  user: authUserSchema,
})

export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>

export const logoutResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
})

export type LogoutResponse = z.infer<typeof logoutResponseSchema>
