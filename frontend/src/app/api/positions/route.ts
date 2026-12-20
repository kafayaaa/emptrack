import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  laravelPositionItemSchema,
  laravelPositionListSchema,
  normalizeLaravelPagination,
  positionFormSchema,
  positionListQuerySchema,
  type PositionListResponse,
} from "@/features/master-data/schema/master-data.schema"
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

  const parsed = positionListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query posisi tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { page, pageSize, search, departmentId, level } = parsed.data

  const upstream = new URL("/api/v1/positions", serverEnv.BACKEND_URL)
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("perPage", String(pageSize))
  if (search) {
    upstream.searchParams.set("search", search)
  }
  if (departmentId) {
    upstream.searchParams.set("departmentId", departmentId)
  }
  if (level !== undefined) {
    upstream.searchParams.set("level", String(level))
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat data posisi.")
    }

    const upstreamData = laravelPositionListSchema.safeParse(await res.json())
    if (!upstreamData.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const body: PositionListResponse = {
      data: upstreamData.data.data,
      meta: normalizeLaravelPagination(upstreamData.data.meta),
    }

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

  const rateLimitError = enforceBffRateLimit(request, "positions:mutate", {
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

  const parsed = positionFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data posisi tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/positions", {
      token: auth.token,
      method: "POST",
      body: {
        departmentId: Number(parsed.data.departmentId),
        title: parsed.data.title,
        level: parsed.data.level,
      },
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat menambahkan posisi.",
      )
    }

    const parsedItem = laravelPositionItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
