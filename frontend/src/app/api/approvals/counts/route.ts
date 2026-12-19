import { type NextRequest } from "next/server"
import { laravelApprovalCountsSchema } from "@/features/approvals/schema/approval.schema"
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
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/approvals/counts", {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat ringkasan antrean approval.")
    }

    const parsed = laravelApprovalCountsSchema.safeParse(await res.json())
    if (!parsed.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsed.data.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}
