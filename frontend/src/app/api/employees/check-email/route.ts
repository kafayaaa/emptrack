import { type NextRequest } from "next/server"
import { z } from "zod"
import { isEmployeeEmailUniqueServer } from "@/features/employees/api/employees.server"
import {
  bffErrorResponse,
  bffPrivateResponse,
  enforceBffRateLimit,
  getTrustedClientIp,
  handleLaravelException,
  requireServerAuthToken,
} from "@/lib/bff-proxy"

const checkEmailQuerySchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  excludeId: z
    .string()
    .trim()
    .max(50, "excludeId maksimal 50 karakter")
    .optional()
    .transform((val) => (val === "" ? undefined : val)),
})

export async function GET(request: NextRequest) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const rateLimitError = enforceBffRateLimit(request, "employees:check-email", {
    limit: 20,
    windowMs: 60_000,
  })
  if (rateLimitError) {
    return rateLimitError
  }

  const searchParams = Object.fromEntries(request.nextUrl.searchParams)
  const parsed = checkEmailQuerySchema.safeParse(searchParams)

  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter email tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { email, excludeId } = parsed.data

  try {
    const isUnique = await isEmployeeEmailUniqueServer(
      email,
      excludeId,
      auth.token,
      getTrustedClientIp(request),
    )
    return await bffPrivateResponse({ isUnique })
  } catch (error) {
    return handleLaravelException(error)
  }
}
