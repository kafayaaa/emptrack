import { type NextRequest } from "next/server"
import { z } from "zod"
import { laravelAssetItemSchema } from "@/features/assets/schema/asset.schema"
import { returnAssetSchema } from "@/features/assets/schema/asset-form.schema"
import {
  assertSameOrigin,
  bffErrorResponse,
  bffPrivateResponse,
  enforceBffRateLimit,
  fetchLaravelBackend,
  getTrustedClientIp,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  readJsonBodyWithLimit,
  requireServerAuthToken,
} from "@/lib/bff-proxy"
import { routeIdParamsSchema } from "@/lib/validation"

export async function POST(request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "assets:return", {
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

  const contentLength = request.headers.get("content-length")
  let rawBody: unknown = {}
  if (contentLength !== "0" && request.body !== null) {
    const bodyResult = await readJsonBodyWithLimit(request)
    if ("response" in bodyResult) {
      return bodyResult.response
    }
    rawBody = bodyResult.data
  }

  const parsed = returnAssetSchema.safeParse(rawBody)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data pengembalian aset tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const payload = {
    notes: parsed.data.notes?.trim() || null,
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/assets/${encodeURIComponent(id)}/return`, {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat mengembalikan aset.",
        {
          notFoundMessage: "Aset tidak ditemukan.",
        },
      )
    }

    const parsedAsset = laravelAssetItemSchema.safeParse(await res.json())
    if (!parsedAsset.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedAsset.data.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}
