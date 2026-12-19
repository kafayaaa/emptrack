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
import {
  approvalRequestSchema,
  laravelApprovalItemSchema,
  type ApprovalRequest,
} from "../schema/approval.schema"

const fetchApprovalByIdCached = cache(
  async (normalizedId: string): Promise<ApprovalRequest | null> => {
    const token = await getServerAuthToken()
    if (!token) {
      throw new ServerAuthError("expired")
    }

    let res: Response
    try {
      res = await fetchLaravelBackend(`/api/v1/approvals/${encodeURIComponent(normalizedId)}`, {
        token,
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

    if (res.status === 404) {
      return null
    }

    if (!res.ok) {
      const err = await extractUpstreamError(res, "Gagal memuat detail pengajuan approval.")
      throw new ServerUpstreamError(
        res.status >= 500 ? 502 : err.status,
        res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
        res.status >= 500 ? "Gagal memuat detail pengajuan approval." : err.message,
        err.details,
      )
    }

    const upstreamJson: unknown = await res.json()
    const wrapped = laravelApprovalItemSchema.safeParse(upstreamJson)
    if (wrapped.success) {
      return wrapped.data.data
    }

    const direct = approvalRequestSchema.safeParse(upstreamJson)
    if (direct.success) {
      return direct.data
    }

    throw new ServerUpstreamError(
      502,
      "UPSTREAM_INVALID",
      "Format data pengajuan approval dari backend tidak sesuai.",
    )
  },
)

/**
 * Server-only fetcher to retrieve approval request details from Laravel API v1.
 */
export async function getApprovalByIdServer(id: string): Promise<ApprovalRequest | null> {
  if (!id || typeof id !== "string" || !id.trim()) {
    return null
  }

  return fetchApprovalByIdCached(id.trim())
}
