import { type NextRequest } from "next/server"
import { z } from "zod"
import {
  changePasswordSchema,
  laravelChangePasswordSchema,
} from "@/features/profile/schema/profile.schema"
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

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "auth:change-password", {
    limit: 10,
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

  const parsed = changePasswordSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Data perubahan password tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/auth/change-password", {
      token: auth.token,
      method: "POST",
      body: parsed.data,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal mengganti password.")
    }

    const upstream = laravelChangePasswordSchema.safeParse(await res.json())
    if (!upstream.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format respons perubahan password dari backend tidak sesuai.",
      )
    }

    return await bffPrivateResponse({
      success: true,
      message: upstream.data.message,
      revokedSessionsCount: upstream.data.meta?.revokedSessionsCount ?? 0,
    })
  } catch (error) {
    return handleLaravelException(error)
  }
}
