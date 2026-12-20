import { NextResponse, type NextRequest } from "next/server"
import { laravelLogoutAllSchema } from "@/features/profile/schema/profile.schema"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import { clearAuthCookie } from "@/lib/auth-server"
import {
  assertSameOrigin,
  bffErrorResponse,
  enforceBffRateLimit,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  requireServerAuthToken,
} from "@/lib/bff-proxy"

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "auth:logout-all", {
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

  try {
    const res = await fetchLaravelBackend("/api/v1/auth/logout-all", {
      token: auth.token,
      method: "POST",
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal logout dari semua perangkat.")
    }

    const upstream = laravelLogoutAllSchema.safeParse(await res.json())
    if (!upstream.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format respons logout semua perangkat dari backend tidak sesuai.",
      )
    }

    const response = NextResponse.json(
      {
        success: true,
        message: upstream.data.message,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        },
      },
    )
    clearAuthCookie(response)
    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
