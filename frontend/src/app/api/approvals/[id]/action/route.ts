import { type NextRequest } from "next/server"
import { z } from "zod"
import {
  approvalActionSchema,
  laravelApprovalItemSchema,
} from "@/features/approvals/schema/approval.schema"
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

export async function POST(request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "approvals:action", {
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
      "ID pengajuan approval tidak valid.",
      z.flattenError(parsedParams.error).fieldErrors,
    )
  }
  const { id } = parsedParams.data

  const bodyResult = await readJsonBodyWithLimit(request)
  if ("response" in bodyResult) {
    return bodyResult.response
  }

  const parsed = approvalActionSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data tindakan approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const payload = {
    action: parsed.data.action,
    comments: parsed.data.comments ?? null,
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/approvals/${encodeURIComponent(id)}/action`, {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat memproses tindakan approval.",
        { notFoundMessage: "Pengajuan approval tidak ditemukan." },
      )
    }

    const parsedItem = laravelApprovalItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}
