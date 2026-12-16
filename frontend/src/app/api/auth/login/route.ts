import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  laravelLoginUpstreamSchema,
  loginCredentialsSchema,
} from "@/features/auth/schema/auth.schema"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import {
  authErrorResponse,
  extractUpstreamError,
  isAbortOrTimeoutError,
  setAuthCookie,
  upstreamAuthHeaders,
} from "@/lib/auth-server"

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return authErrorResponse(400, "INVALID_JSON", "Payload JSON tidak valid.")
  }

  const parsed = loginCredentialsSchema.safeParse(body)
  if (!parsed.success) {
    return authErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Email atau password tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const upstreamUrl = new URL("/api/v1/auth/login", serverEnv.BACKEND_URL)
    const upstreamRes = await fetch(upstreamUrl, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: {
        ...upstreamAuthHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parsed.data),
    })

    if (!upstreamRes.ok) {
      const err = await extractUpstreamError(
        upstreamRes,
        "Gagal melakukan autentikasi ke server backend.",
      )
      return authErrorResponse(
        upstreamRes.status >= 500 ? 502 : err.status,
        err.code,
        err.message,
        err.details,
      )
    }

    const upstreamJson: unknown = await upstreamRes.json()
    const validatedUpstream = laravelLoginUpstreamSchema.safeParse(upstreamJson)

    if (!validatedUpstream.success) {
      return authErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format respons autentikasi backend tidak sesuai.",
      )
    }

    const { token, user } = validatedUpstream.data.data
    const response = NextResponse.json(
      { user },
      {
        status: 200,
        headers: {
          "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        },
      },
    )

    setAuthCookie(response, token)
    return response
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      return authErrorResponse(
        504,
        "GATEWAY_TIMEOUT",
        "Permintaan login ke backend melebihi batas waktu 5 detik.",
      )
    }

    return authErrorResponse(
      503,
      "BACKEND_UNREACHABLE",
      "Tidak dapat terhubung ke server autentikasi.",
    )
  }
}
