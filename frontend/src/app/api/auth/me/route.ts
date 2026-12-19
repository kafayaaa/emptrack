import { NextResponse, type NextRequest } from "next/server"
import { serverEnv } from "@/env.server"
import { laravelMeUpstreamSchema } from "@/features/auth/schema/auth.schema"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import {
  authErrorResponse,
  clearAuthCookie,
  extractUpstreamError,
  getServerAuthActivityCookie,
  getServerAuthToken,
  setAuthActivityCookie,
  touchAuthActivityCookie,
  upstreamAuthHeaders,
} from "@/lib/auth-server"
import { getTrustedClientIp, handleLaravelException } from "@/lib/bff-proxy"

export async function GET(request?: NextRequest) {
  const token = await getServerAuthToken()

  if (!token) {
    const response = authErrorResponse(
      401,
      "UNAUTHENTICATED",
      "Sesi tidak ditemukan atau sudah berakhir.",
    )
    clearAuthCookie(response)
    return response
  }

  const clientIp = request ? getTrustedClientIp(request) : null

  try {
    const upstreamUrl = new URL("/api/v1/auth/me", serverEnv.BACKEND_URL)
    const upstreamRes = await fetch(upstreamUrl, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: upstreamAuthHeaders(token, clientIp),
    })

    if (!upstreamRes.ok) {
      const err = await extractUpstreamError(upstreamRes, "Gagal memverifikasi sesi pengguna.")
      const response = authErrorResponse(
        upstreamRes.status >= 500 ? 502 : err.status,
        err.code,
        err.message,
        err.details,
      )

      if (upstreamRes.status === 401 || upstreamRes.status === 403) {
        clearAuthCookie(response)
      }

      return response
    }

    const upstreamJson: unknown = await upstreamRes.json()
    const validatedUpstream = laravelMeUpstreamSchema.safeParse(upstreamJson)

    if (!validatedUpstream.success) {
      return authErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format profil pengguna dari backend tidak sesuai.",
      )
    }

    const response = NextResponse.json(
      { user: validatedUpstream.data.data },
      {
        status: 200,
        headers: {
          "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        },
      },
    )

    if (validatedUpstream.data.meta) {
      setAuthActivityCookie(response, validatedUpstream.data.meta)
    } else {
      touchAuthActivityCookie(response, await getServerAuthActivityCookie())
    }

    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
