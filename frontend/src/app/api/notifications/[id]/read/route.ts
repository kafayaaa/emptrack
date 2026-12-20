import { type NextRequest } from "next/server"
import {
  laravelNotificationItemSchema,
  notificationIdSchema,
} from "@/features/notifications/schema/notification.schema"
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

export async function PATCH(
  request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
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

  const { id } = await segmentData.params
  const parsedId = notificationIdSchema.safeParse(id)
  if (!parsedId.success) {
    return bffErrorResponse(400, "INVALID_ID", "ID notifikasi tidak valid.")
  }

  try {
    const res = await fetchLaravelBackend(
      `/api/v1/notifications/${encodeURIComponent(parsedId.data)}/read`,
      {
        token: auth.token,
        method: "PATCH",
        clientIp: getTrustedClientIp(request),
      },
    )

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal menandai notifikasi sebagai dibaca.", {
        notFoundMessage: "Notifikasi tidak ditemukan.",
      })
    }

    const parsed = laravelNotificationItemSchema.safeParse(await res.json())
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
