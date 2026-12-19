import { type NextRequest } from "next/server"
import { z } from "zod"
import {
  assertSameOrigin,
  bffErrorResponse,
  bffPrivateResponse,
  enforceBffRateLimit,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  readJsonBodyWithLimit,
  requireServerAuthToken,
} from "@/lib/bff-proxy"
import { bulkDeleteBodySchema } from "@/lib/validation"

const bulkDeleteUpstreamResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  deletedCount: z.number().int().nonnegative(),
})

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "employees:bulk-delete", {
    limit: 20,
    windowMs: 60_000,
  })
  if (rateLimitError) {
    return rateLimitError
  }

  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = bulkDeleteBodySchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Daftar ID karyawan tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/employees/bulk-delete", {
      token: auth.token,
      method: "POST",
      body: { ids: parsed.data.ids.map(Number) },
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat mengarsipkan karyawan terpilih.",
      )
    }

    const validated = bulkDeleteUpstreamResponseSchema.safeParse(await res.json())
    if (!validated.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format data balasan backend tidak sesuai skema.",
      )
    }

    return await bffPrivateResponse(validated.data, { status: 200 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
