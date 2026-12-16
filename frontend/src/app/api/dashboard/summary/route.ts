import { NextResponse } from "next/server"
import { getDashboardSummaryServer } from "@/features/dashboard/api/dashboard.server"
import { bffErrorResponse, requireServerAuthToken } from "@/lib/bff-proxy"

export async function GET() {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  try {
    const summary = await getDashboardSummaryServer(auth.token)

    return NextResponse.json(summary, {
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=120",
      },
    })
  } catch {
    return bffErrorResponse(500, "DASHBOARD_ERROR", "Gagal memuat ringkasan data dashboard.")
  }
}
