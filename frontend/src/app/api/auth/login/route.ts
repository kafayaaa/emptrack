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
  setAuthCookie,
  upstreamAuthHeaders,
} from "@/lib/auth-server"
import {
  assertSameOrigin,
  enforceBffRateLimit,
  getTrustedClientIp,
  handleLaravelException,
  readJsonBodyWithLimit,
} from "@/lib/bff-proxy"

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = loginCredentialsSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return authErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Email atau password tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase()
  const emailLimitError = enforceBffRateLimit(request, "auth:login:email", {
    limit: 5,
    windowMs: 60_000,
    keySuffix: normalizedEmail,
  })
  if (emailLimitError) {
    return emailLimitError
  }

  const ipLimitError = enforceBffRateLimit(request, "auth:login:ip", {
    limit: 30,
    windowMs: 60_000,
  })
  if (ipLimitError) {
    return ipLimitError
  }

  const clientIp = getTrustedClientIp(request)

  try {
    const upstreamUrl = new URL("/api/v1/auth/login", serverEnv.BACKEND_URL)
    const upstreamRes = await fetch(upstreamUrl, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: {
        ...upstreamAuthHeaders(undefined, clientIp),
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

    const { token, user, expiresAt, idleTimeoutMinutes } = validatedUpstream.data.data
    const response = NextResponse.json(
      { user },
      {
        status: 200,
        headers: {
          "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        },
      },
    )

    setAuthCookie(response, token, { expiresAt, idleTimeoutMinutes })
    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
