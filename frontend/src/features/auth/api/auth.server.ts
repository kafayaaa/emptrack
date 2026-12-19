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
import { laravelMeUpstreamSchema, type AuthUser } from "../schema/auth.schema"

/**
 * Server-only helper untuk mengambil profil user aktif (beserta roles & permissions)
 * dari Laravel GET /api/v1/auth/me dengan cache: "no-store" dan timeout 5 detik.
 * Dibungkus React.cache() untuk deduplikasi dalam satu request SSR (layout + page).
 */
export const getCurrentUserServer = cache(async (tokenOverride?: string): Promise<AuthUser> => {
  const token = tokenOverride ?? (await getServerAuthToken())
  if (!token) {
    throw new ServerAuthError("expired")
  }

  let res: Response
  try {
    res = await fetchLaravelBackend("/api/v1/auth/me", {
      token,
      timeoutMs: 5000,
    })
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
    const err = await extractUpstreamError(res, "Gagal memverifikasi sesi pengguna.")
    throw new ServerUpstreamError(
      res.status >= 500 ? 502 : err.status,
      res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
      res.status >= 500 ? "Gagal memverifikasi sesi pengguna." : err.message,
      err.details,
    )
  }

  const upstreamJson: unknown = await res.json()
  const parsed = laravelMeUpstreamSchema.safeParse(upstreamJson)

  if (!parsed.success) {
    throw new ServerUpstreamError(
      502,
      "UPSTREAM_INVALID",
      "Format profil pengguna dari backend tidak sesuai.",
    )
  }

  return parsed.data.data
})
