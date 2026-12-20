import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import { normalizeLaravelPagination } from "@/features/master-data/schema/master-data.schema"
import {
  laravelUserItemSchema,
  laravelUserListSchema,
  userCreateSchema,
  userListQuerySchema,
  type UserListResponse,
} from "@/features/users/schema/user.schema"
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

  const parsed = userListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query pengguna tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { page, pageSize, search, role, isActive } = parsed.data

  const upstream = new URL("/api/v1/users", serverEnv.BACKEND_URL)
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("perPage", String(pageSize))
  if (search) {
    upstream.searchParams.set("search", search)
  }
  if (role) {
    upstream.searchParams.set("role", role)
  }
  if (isActive !== undefined) {
    upstream.searchParams.set("isActive", isActive === "true" ? "1" : "0")
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat data pengguna.")
    }

    const upstreamData = laravelUserListSchema.safeParse(await res.json())
    if (!upstreamData.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const body: UserListResponse = {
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

  const rateLimitError = enforceBffRateLimit(request, "users:mutate", {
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

  const parsed = userCreateSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data pengguna tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const payload: Record<string, unknown> = {
    name: parsed.data.name,
    email: parsed.data.email,
    password: parsed.data.password,
    role: parsed.data.role,
    isActive: parsed.data.isActive,
    employeeId: parsed.data.employeeId !== null ? Number(parsed.data.employeeId) : null,
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/users", {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat menambahkan pengguna.",
      )
    }

    const parsedItem = laravelUserItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
