import { type NextRequest } from "next/server"
import { z } from "zod"
import { numericIdStringSchema } from "@/features/master-data/schema/master-data.schema"
import { laravelUserItemSchema, userUpdateSchema } from "@/features/users/schema/user.schema"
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

const idParamsSchema = z.object({ id: numericIdStringSchema })

export async function GET(request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const parsedParams = idParamsSchema.safeParse(await segmentData.params)
  if (!parsedParams.success) {
    return bffErrorResponse(
      400,
      "INVALID_ID",
      "ID pengguna tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  try {
    const res = await fetchLaravelBackend(`/api/v1/users/${encodeURIComponent(id)}`, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Backend mengembalikan error.", {
        notFoundMessage: "Pengguna tidak ditemukan.",
      })
    }

    const parsedItem = laravelUserItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data)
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

  const parsedParams = idParamsSchema.safeParse(await segmentData.params)
  if (!parsedParams.success) {
    return bffErrorResponse(
      400,
      "INVALID_ID",
      "ID pengguna tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = userUpdateSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data pengguna tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const hasEmployeeId =
    typeof bodyResult.data === "object" &&
    bodyResult.data !== null &&
    Object.prototype.hasOwnProperty.call(bodyResult.data, "employeeId")

  const payload: Record<string, unknown> = {}
  if (parsed.data.name !== undefined) {
    payload.name = parsed.data.name
  }
  if (parsed.data.email !== undefined) {
    payload.email = parsed.data.email
  }
  if (parsed.data.isActive !== undefined) {
    payload.isActive = parsed.data.isActive
  }
  if (hasEmployeeId) {
    payload.employeeId =
      parsed.data.employeeId !== null && parsed.data.employeeId !== undefined
        ? Number(parsed.data.employeeId)
        : null
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/users/${encodeURIComponent(id)}`, {
      token: auth.token,
      method: "PATCH",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat memperbarui pengguna.",
        { notFoundMessage: "Pengguna tidak ditemukan." },
      )
    }

    const parsedItem = laravelUserItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}

export const PUT = PATCH
