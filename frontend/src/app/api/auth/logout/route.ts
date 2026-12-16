import { NextResponse } from "next/server"
import { serverEnv } from "@/env.server"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import { clearAuthCookie, getServerAuthToken, upstreamAuthHeaders } from "@/lib/auth-server"

export async function POST() {
  const token = await getServerAuthToken()

  if (token) {
    try {
      const upstreamUrl = new URL("/api/v1/auth/logout", serverEnv.BACKEND_URL)
      await fetch(upstreamUrl, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
        headers: upstreamAuthHeaders(token),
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
