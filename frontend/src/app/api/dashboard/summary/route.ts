import { getDashboardSummaryServer } from "@/features/dashboard/api/dashboard.server"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"
import {
  bffErrorResponse,
  bffPrivateResponse,
  handleLaravelException,
  requireServerAuthToken,
} from "@/lib/bff-proxy"

export async function GET() {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  try {
    const summary = await getDashboardSummaryServer(auth.token)
    return await bffPrivateResponse(summary)
  } catch (error) {
    if (error instanceof ServerAuthError || error instanceof ServerUpstreamError) {
      return handleLaravelException(error)
    }
    return bffErrorResponse(500, "DASHBOARD_ERROR", "Gagal memuat ringkasan data dashboard.")
  }
}
