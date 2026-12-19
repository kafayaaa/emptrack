import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  assetHistoryQuerySchema,
  assetHistoryResponseSchema,
  type AssetHistoryResponse,
} from "@/features/assets/schema/asset.schema"
import {
  bffErrorResponse,
  bffPrivateResponse,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  requireServerAuthToken,
} from "@/lib/bff-proxy"
import { routeIdParamsSchema } from "@/lib/validation"

export async function GET(request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const parsedParams = routeIdParamsSchema.safeParse(await segmentData.params)
  if (!parsedParams.success) {
    return bffErrorResponse(
      400,
      "INVALID_ID",
      "ID aset tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  const parsedQuery = assetHistoryQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  )
  if (!parsedQuery.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query riwayat tidak valid.",
      z.flattenError(parsedQuery.error).fieldErrors,
    )
  }

  const { page, pageSize } = parsedQuery.data
  const upstream = new URL(
    `/api/v1/assets/${encodeURIComponent(id)}/history`,
    serverEnv.BACKEND_URL,
  )
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("pageSize", String(pageSize))

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat memuat riwayat aset.",
        {
          notFoundMessage: "Aset tidak ditemukan.",
        },
      )
    }

    const parsedHistory = assetHistoryResponseSchema.safeParse(await res.json())
    if (!parsedHistory.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const { data, meta } = parsedHistory.data
    if (meta.total > 0 && page > meta.totalPages) {
      return bffErrorResponse(
        404,
        "PAGE_OUT_OF_RANGE",
        "Halaman riwayat penugasan tidak ditemukan.",
      )
    }

    const body: AssetHistoryResponse = { data, meta }
    return await bffPrivateResponse(body)
  } catch (error) {
    return handleLaravelException(error)
  }
}
