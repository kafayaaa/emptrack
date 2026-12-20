import { type NextRequest } from "next/server"
import { z } from "zod"
import { numericIdStringSchema } from "@/features/master-data/schema/master-data.schema"
import { laravelUserItemSchema, userRoleUpdateSchema } from "@/features/users/schema/user.schema"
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

  const parsed = userRoleUpdateSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Role pengguna tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/users/${encodeURIComponent(id)}/role`, {
      token: auth.token,
      method: "PATCH",
      body: parsed.data,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat mengubah role pengguna.",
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
