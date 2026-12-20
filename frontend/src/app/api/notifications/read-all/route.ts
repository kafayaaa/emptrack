import { type NextRequest } from "next/server"
import { laravelMarkAllReadSchema } from "@/features/notifications/schema/notification.schema"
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

export async function PATCH(request: NextRequest) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "notifications:mutate", {
    limit: 60,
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
    const res = await fetchLaravelBackend("/api/v1/notifications/read-all", {
      token: auth.token,
      method: "PATCH",
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal menandai semua notifikasi sebagai dibaca.")
    }

    const parsed = laravelMarkAllReadSchema.safeParse(await res.json())
    if (!parsed.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format respons notifikasi dari backend tidak sesuai.",
      )
    }

    return await bffPrivateResponse(parsed.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}
