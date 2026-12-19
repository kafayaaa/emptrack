import "server-only"
import { cache } from "react"
import { resolveAuthExpiryReasonFromMessage } from "@/lib/auth-cookie"
import {
  ServerAuthError,
  ServerUpstreamError,
  extractUpstreamError,
  getServerAuthToken,
  isAbortOrTimeoutError,
} from "@/lib/auth-server"
import { fetchLaravelBackend } from "@/lib/bff-proxy"
import { laravelDashboardSummarySchema, type DashboardSummary } from "../schema/dashboard.schema"

/**
 * Server-only fetcher untuk mengambil ringkasan metrik dashboard dari Laravel API v1.
 * Dibungkus React.cache() untuk deduplikasi dalam satu request SSR dan selalu no-store.
 */
export const getDashboardSummaryServer = cache(
  async (tokenOverride?: string): Promise<DashboardSummary> => {
    const token = tokenOverride ?? (await getServerAuthToken())
    if (!token) {
      throw new ServerAuthError("expired")
    }

    let res: Response
    try {
      res = await fetchLaravelBackend("/api/v1/dashboard/summary", { token })
    } catch (error) {
      if (isAbortOrTimeoutError(error)) {
        throw new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons.")
      }
      throw new ServerUpstreamError(502, "UPSTREAM_UNREACHABLE", "Backend tidak dapat dihubungi.")
    }

    if (res.status === 401) {
      const err = await extractUpstreamError(res, "Sesi autentikasi telah berakhir.")
      throw new ServerAuthError(resolveAuthExpiryReasonFromMessage(err.message), err.message)
    }

    if (!res.ok) {
      const err = await extractUpstreamError(res, "Gagal memuat ringkasan data dashboard.")
      throw new ServerUpstreamError(
        res.status >= 500 ? 502 : err.status,
        res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
        res.status >= 500 ? "Gagal memuat ringkasan data dashboard." : err.message,
        err.details,
      )
    }

    const parsed = laravelDashboardSummarySchema.safeParse(await res.json())
    if (!parsed.success) {
      throw new ServerUpstreamError(
        502,
        "UPSTREAM_INVALID",
        "Format ringkasan dashboard dari backend tidak sesuai.",
      )
    }

    return parsed.data.data
  },
)
