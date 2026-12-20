import { type NextRequest } from "next/server"
import { z } from "zod"
import {
  laravelProfileUpstreamSchema,
  updateProfileSchema,
} from "@/features/profile/schema/profile.schema"
import { setAuthActivityCookie } from "@/lib/auth-server"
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

export async function GET(request: NextRequest) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/auth/me?include=profile", {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat profil pengguna.")
    }

    const parsed = laravelProfileUpstreamSchema.safeParse(await res.json())
    if (!parsed.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format profil pengguna dari backend tidak sesuai.",
      )
    }

    const { employee, ...user } = parsed.data.data
    const response = await bffPrivateResponse({
      user,
      employee: employee ?? null,
    })

    if (parsed.data.meta) {
      setAuthActivityCookie(response, parsed.data.meta)
    }

    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}

export async function PATCH(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "profile:update", {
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

  const parsed = updateProfileSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Data profil tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/auth/me?include=profile", {
      token: auth.token,
      method: "PATCH",
      body: { name: parsed.data.name },
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memperbarui profil pengguna.")
    }

    const parsedUpstream = laravelProfileUpstreamSchema.safeParse(await res.json())
    if (!parsedUpstream.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format profil pengguna dari backend tidak sesuai.",
      )
    }

    const { employee, ...user } = parsedUpstream.data.data
    const response = await bffPrivateResponse({
      user,
      employee: employee ?? null,
    })

    if (parsedUpstream.data.meta) {
      setAuthActivityCookie(response, parsedUpstream.data.meta)
    }

    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
