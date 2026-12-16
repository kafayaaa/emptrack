import { NextResponse } from "next/server"
import { serverEnv } from "@/env.server"
import { laravelMeUpstreamSchema } from "@/features/auth/schema/auth.schema"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import {
  authErrorResponse,
  clearAuthCookie,
  extractUpstreamError,
  getServerAuthToken,
  isAbortOrTimeoutError,
  upstreamAuthHeaders,
} from "@/lib/auth-server"

export async function GET() {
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

  try {
    const upstreamUrl = new URL("/api/v1/auth/me", serverEnv.BACKEND_URL)
    const upstreamRes = await fetch(upstreamUrl, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: upstreamAuthHeaders(token),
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

    return NextResponse.json(
      { user: validatedUpstream.data.data },
      {
        status: 200,
        headers: {
          "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        },
      },
    )
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      return authErrorResponse(
        504,
        "GATEWAY_TIMEOUT",
        "Verifikasi sesi melebihi batas waktu 5 detik.",
      )
    }

    return authErrorResponse(
      503,
      "BACKEND_UNREACHABLE",
      "Tidak dapat terhubung ke server autentikasi.",
    )
  }
}
