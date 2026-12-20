import { type NextRequest } from "next/server"
import {
  laravelRevokeTokenSchema,
  tokenIdParamSchema,
} from "@/features/profile/schema/profile.schema"
import { clearAuthCookie } from "@/lib/auth-server"
import {
  assertSameOrigin,
  bffErrorResponse,
  bffPrivateResponse,
  enforceBffRateLimit,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  requireServerAuthToken,
} from "@/lib/bff-proxy"

export async function DELETE(
  request: NextRequest,
  segmentData: { params: Promise<{ tokenId: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "auth:tokens:revoke", {
    limit: 30,
    windowMs: 60_000,
  })
  if (rateLimitError) {
    return rateLimitError
  }

  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const { tokenId } = await segmentData.params
  const parsedId = tokenIdParamSchema.safeParse(tokenId)
  if (!parsedId.success) {
    return bffErrorResponse(400, "INVALID_ID", "ID sesi tidak valid.")
  }

  try {
    const res = await fetchLaravelBackend(
      `/api/v1/auth/tokens/${encodeURIComponent(parsedId.data)}`,
      {
        token: auth.token,
        method: "DELETE",
        clientIp: getTrustedClientIp(request),
      },
    )

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal mencabut sesi.", {
        notFoundMessage: "Sesi tidak ditemukan.",
      })
    }

    const upstream = laravelRevokeTokenSchema.safeParse(await res.json())
    if (!upstream.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format respons pencabutan sesi dari backend tidak sesuai.",
      )
    }

    const response = await bffPrivateResponse({
      success: true,
      message: upstream.data.message,
      revokedTokenId: upstream.data.meta.revokedTokenId,
      revokedCurrent: upstream.data.meta.revokedCurrent,
    })

    if (upstream.data.meta.revokedCurrent) {
      clearAuthCookie(response)
    }

    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
