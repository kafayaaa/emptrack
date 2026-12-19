import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { laravelAssetItemSchema } from "@/features/assets/schema/asset.schema"
import { patchAssetFormSchema } from "@/features/assets/schema/asset-form.schema"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import { getServerAuthActivityCookie, touchAuthActivityCookie } from "@/lib/auth-server"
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

  try {
    const res = await fetchLaravelBackend(`/api/v1/assets/${encodeURIComponent(id)}`, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error.", {
        notFoundMessage: "Aset tidak ditemukan.",
      })
    }

    const parsed = laravelAssetItemSchema.safeParse(await res.json())
    if (!parsed.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsed.data.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}

export async function PATCH(
  request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "assets:mutate", {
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

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = patchAssetFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data aset tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const patchData: Record<string, unknown> = { ...parsed.data }

  if (parsed.data.status && parsed.data.status !== "assigned") {
    patchData.assignedToId = null
  } else if (parsed.data.assignedToId !== undefined && !parsed.data.assignedToId) {
    patchData.assignedToId = null
  }

  if (parsed.data.notes !== undefined && !parsed.data.notes) {
    patchData.notes = null
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/assets/${encodeURIComponent(id)}`, {
      token: auth.token,
      method: "PATCH",
      body: patchData,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat update.", {
        notFoundMessage: "Aset tidak ditemukan.",
      })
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

export async function DELETE(
  request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "assets:mutate", {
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

  try {
    const res = await fetchLaravelBackend(`/api/v1/assets/${encodeURIComponent(id)}`, {
      token: auth.token,
      method: "DELETE",
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat menghapus.", {
        notFoundMessage: "Aset tidak ditemukan.",
      })
    }

    const response = new NextResponse(null, {
      status: 204,
      headers: {
        "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
      },
    })
    touchAuthActivityCookie(response, await getServerAuthActivityCookie())
    return response
  } catch (error) {
    return handleLaravelException(error)
  }
}
