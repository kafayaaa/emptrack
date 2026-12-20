import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  laravelProjectItemSchema,
  laravelProjectListSchema,
  normalizeLaravelPagination,
  projectFormSchema,
  projectListQuerySchema,
  type ProjectListResponse,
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

  const parsed = projectListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query proyek tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { page, pageSize, search, departmentId, status, sortBy, sortOrder } = parsed.data

  const upstream = new URL("/api/v1/projects", serverEnv.BACKEND_URL)
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("perPage", String(pageSize))
  if (sortBy) {
    upstream.searchParams.set("sort", sortOrder === "desc" ? `-${sortBy}` : sortBy)
  }
  if (search) {
    upstream.searchParams.set("filter[search]", search)
  }
  if (departmentId) {
    upstream.searchParams.set("filter[departmentId]", departmentId)
  }
  if (status) {
    upstream.searchParams.set("filter[status]", status)
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat data proyek.")
    }

    const upstreamData = laravelProjectListSchema.safeParse(await res.json())
    if (!upstreamData.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const body: ProjectListResponse = {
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

  const rateLimitError = enforceBffRateLimit(request, "projects:mutate", {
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

  const parsed = projectFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data proyek tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/projects", {
      token: auth.token,
      method: "POST",
      body: {
        projectCode: parsed.data.projectCode,
        name: parsed.data.name,
        departmentId: Number(parsed.data.departmentId),
        status: parsed.data.status,
        startDate: parsed.data.startDate,
      },
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat menambahkan proyek.",
      )
    }

    const parsedItem = laravelProjectItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
