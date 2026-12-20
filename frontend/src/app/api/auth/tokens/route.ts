import { type NextRequest } from "next/server"
import { laravelTokensListSchema } from "@/features/profile/schema/profile.schema"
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
    const res = await fetchLaravelBackend("/api/v1/auth/tokens", {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat daftar sesi aktif.")
    }

    const parsed = laravelTokensListSchema.safeParse(await res.json())
    if (!parsed.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format daftar sesi dari backend tidak sesuai.",
      )
    }

    return await bffPrivateResponse(parsed.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}
