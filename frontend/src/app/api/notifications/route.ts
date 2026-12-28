import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  laravelNotificationListSchema,
  notificationListQuerySchema,
} from "@/features/notifications/schema/notification.schema"
import { BACKGROUND_POLL_HEADER } from "@/lib/auth-cookie"
import {
  bffErrorResponse,
  bffPrivateResponse,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  requireServerAuthToken,
} from "@/lib/bff-proxy"

export async function GET(request: NextRequest) {
  const requestStartedAtMs = Date.now()
  const isBackgroundPoll = request.headers.get(BACKGROUND_POLL_HEADER) === "1"

  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const parsed = notificationListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  )
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query notifikasi tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const upstream = new URL("/api/v1/notifications", serverEnv.BACKEND_URL)
  upstream.searchParams.set("page", String(parsed.data.page))
  upstream.searchParams.set("pageSize", String(parsed.data.pageSize))
  if (parsed.data.unreadOnly) {
    upstream.searchParams.set("unreadOnly", "true")
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat daftar notifikasi.")
    }

    const upstreamList = laravelNotificationListSchema.safeParse(await res.json())
    if (!upstreamList.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format daftar notifikasi dari backend tidak sesuai.",
      )
    }

    return await bffPrivateResponse(upstreamList.data, {
      skipActivityTouch: isBackgroundPoll,
      requestStartedAtMs,
    })
  } catch (error) {
    return handleLaravelException(error)
  }
}
