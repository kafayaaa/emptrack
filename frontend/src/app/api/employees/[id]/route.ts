import { NextResponse, type NextRequest } from "next/server"
import { z } from "zod"
import { laravelEmployeeItemSchema } from "@/features/employees/schema/employee.schema"
import { employeeFormSchema } from "@/features/employees/schema/employee-form.schema"
import { isEmployeeEmailUniqueServer } from "@/features/employees/api/employees.server"
import {
  bffErrorResponse,
  fetchLaravelBackend,
  handleLaravelException,
  handleLaravelUpstreamFailure,
  requireServerAuthToken,
} from "@/lib/bff-proxy"
import { routeIdParamsSchema } from "@/lib/validation"

export async function GET(_request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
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

    return NextResponse.json(parsed.data.data, {
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=120",
      },
    })
  } catch (error) {
    return handleLaravelException(error)
  }
}

export async function PATCH(
  request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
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

  let bodyJson: unknown
  try {
    bodyJson = await request.json()
  } catch {
    return bffErrorResponse(400, "INVALID_JSON", "Format body request bukan JSON yang valid.")
  }

  const parsed = employeeFormSchema.safeParse(bodyJson)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data karyawan tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const isUnique = await isEmployeeEmailUniqueServer(parsed.data.email, id, auth.token)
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

    return NextResponse.json(validated.data.data, { status: 200 })
  } catch (error) {
    return handleLaravelException(error)
  }
}

export const PUT = PATCH

export async function DELETE(
  _request: NextRequest,
  segmentData: { params: Promise<{ id: string }> },
) {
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
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error saat menghapus.", {
        notFoundMessage: "Karyawan tidak ditemukan.",
      })
    }

    return NextResponse.json(
      { success: true, message: "Karyawan berhasil dihapus." },
      { status: 200 },
    )
  } catch (error) {
    return handleLaravelException(error)
  }
}
