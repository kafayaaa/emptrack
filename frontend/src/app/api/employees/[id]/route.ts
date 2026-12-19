import { type NextRequest } from "next/server"
import { z } from "zod"
import { laravelEmployeeItemSchema } from "@/features/employees/schema/employee.schema"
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
      "ID karyawan tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  try {
    const res = await fetchLaravelBackend(`/api/v1/employees/${encodeURIComponent(id)}`, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error.", {
        notFoundMessage: "Karyawan tidak ditemukan.",
      })
    }

    const parsed = laravelEmployeeItemSchema.safeParse(await res.json())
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

  const parsedParams = routeIdParamsSchema.safeParse(await segmentData.params)
  if (!parsedParams.success) {
    return bffErrorResponse(
      400,
      "INVALID_ID",
      "ID karyawan tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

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
    const isUnique = await isEmployeeEmailUniqueServer(parsed.data.email, id, auth.token, clientIp)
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
    const res = await fetchLaravelBackend(`/api/v1/employees/${encodeURIComponent(id)}`, {
      token: auth.token,
      method: "PATCH",
      body: parsed.data,
      clientIp,
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat memperbarui.", {
        notFoundMessage: "Karyawan tidak ditemukan.",
      })
    }

    const validated = laravelEmployeeItemSchema.safeParse(await res.json())
    if (!validated.success) {
      return bffErrorResponse(
        502,
        "UPSTREAM_INVALID",
        "Format data balasan backend tidak sesuai skema.",
      )
    }

    return await bffPrivateResponse(validated.data.data, { status: 200 })
  } catch (error) {
    return handleLaravelException(error)
  }
}

export const PUT = PATCH

export async function DELETE(
  request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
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

  const parsedParams = routeIdParamsSchema.safeParse(await segmentData.params)
  if (!parsedParams.success) {
    return bffErrorResponse(
      400,
      "INVALID_ID",
      "ID karyawan tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  try {
    const res = await fetchLaravelBackend(`/api/v1/employees/${encodeURIComponent(id)}`, {
      token: auth.token,
      method: "DELETE",
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat menghapus.", {
        notFoundMessage: "Karyawan tidak ditemukan.",
      })
    }

    return await bffPrivateResponse(
      { success: true, message: "Karyawan berhasil dihapus." },
      { status: 200 },
    )
  } catch (error) {
    return handleLaravelException(error)
  }
}
