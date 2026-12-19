import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  assetListQuerySchema,
  laravelAssetItemSchema,
  laravelAssetListSchema,
  type AssetListResponse,
} from "@/features/assets/schema/asset.schema"
import { assetFormSchema } from "@/features/assets/schema/asset-form.schema"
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

export async function GET(request: NextRequest) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const parsed = assetListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { page, pageSize, search, sortBy, sortOrder, ...filters } = parsed.data

  const upstream = new URL("/api/v1/assets", serverEnv.BACKEND_URL)
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("pageSize", String(pageSize))

  if (sortBy) {
    upstream.searchParams.set("sort", sortOrder === "desc" ? `-${sortBy}` : sortBy)
  }

  if (search) {
    upstream.searchParams.set("filter[search]", search)
  }

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) {
      upstream.searchParams.set(`filter[${key}]`, value)
    }
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error.")
    }

    const upstreamData = laravelAssetListSchema.safeParse(await res.json())
    if (!upstreamData.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const { data, meta } = upstreamData.data
    if (meta.total > 0 && page > meta.totalPages) {
      return bffErrorResponse(404, "PAGE_OUT_OF_RANGE", "Halaman tidak ditemukan.")
    }

    const body: AssetListResponse = { data, meta }
    return await bffPrivateResponse(body)
  } catch (error) {
    return handleLaravelException(error)
  }
}

export async function POST(request: NextRequest) {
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

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = assetFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data aset tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const isAssigned = parsed.data.status === "assigned" && Boolean(parsed.data.assignedToId)
  const payload = {
    ...parsed.data,
    assetTag: parsed.data.assetTag?.trim() || null,
    assignedToId: isAssigned ? parsed.data.assignedToId : null,
    notes: parsed.data.notes?.trim() || null,
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/assets", {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat menyimpan.")
    }

    const parsedAsset = laravelAssetItemSchema.safeParse(await res.json())
    if (!parsedAsset.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Data aset yang disimpan tidak sesuai spesifikasi schema.",
      )
    }

    return await bffPrivateResponse(parsedAsset.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
