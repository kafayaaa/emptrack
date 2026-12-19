import { NextResponse, type NextRequest } from "next/server"
import { serverEnv } from "@/env.server"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import { clearAuthCookie, getServerAuthToken, upstreamAuthHeaders } from "@/lib/auth-server"
import { assertSameOrigin, enforceBffRateLimit, getTrustedClientIp } from "@/lib/bff-proxy"

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "auth:logout", {
    limit: 30,
    windowMs: 60_000,
  })
  if (rateLimitError) {
    return rateLimitError
  }

  const token = await getServerAuthToken()
  const clientIp = getTrustedClientIp(request)

  if (token) {
    try {
      const upstreamUrl = new URL("/api/v1/auth/logout", serverEnv.BACKEND_URL)
      await fetch(upstreamUrl, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
        headers: upstreamAuthHeaders(token, clientIp),
      })
    } catch {
      // Tetap lanjutkan penghapusan cookie HttpOnly meski upstream logout gagal atau timeout.
    }
  }

  const response = NextResponse.json(
    {
      success: true,
      message: "Logged out successfully.",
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
}
