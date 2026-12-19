import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  employeeListQuerySchema,
  laravelEmployeeItemSchema,
  laravelEmployeeListSchema,
  type EmployeeListResponse,
} from "@/features/employees/schema/employee.schema"
import { employeeFormSchema } from "@/features/employees/schema/employee-form.schema"
import { isEmployeeEmailUniqueServer } from "@/features/employees/api/employees.server"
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

  const parsed = employeeListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { page, pageSize, search, sortBy, sortOrder, ...filters } = parsed.data

  const upstream = new URL("/api/v1/employees", serverEnv.BACKEND_URL)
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

    const upstreamData = laravelEmployeeListSchema.safeParse(await res.json())
    if (!upstreamData.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    const { data, meta } = upstreamData.data
    if (meta.total > 0 && page > meta.totalPages) {
      return bffErrorResponse(404, "PAGE_OUT_OF_RANGE", "Halaman tidak ditemukan.")
    }

    const body: EmployeeListResponse = { data, meta }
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

  const rateLimitError = enforceBffRateLimit(request, "employees:mutate", {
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

  const parsed = employeeFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data karyawan tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const clientIp = getTrustedClientIp(request)

  try {
    const isUnique = await isEmployeeEmailUniqueServer(
      parsed.data.email,
      undefined,
      auth.token,
      clientIp,
    )
    if (!isUnique) {
      return bffErrorResponse(
        409,
        "EMAIL_ALREADY_EXISTS",
        "Email perusahaan sudah digunakan oleh karyawan lain.",
        { email: ["Email perusahaan sudah digunakan oleh karyawan lain."] },
      )
    }
  } catch (error) {
    return handleLaravelException(error)
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/employees", {
      token: auth.token,
      method: "POST",
      body: parsed.data,
      clientIp,
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat menyimpan.")
    }

    const validatedData = laravelEmployeeItemSchema.safeParse(await res.json())
    if (!validatedData.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format data balasan backend tidak sesuai skema.",
      )
    }

    return await bffPrivateResponse(validatedData.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
