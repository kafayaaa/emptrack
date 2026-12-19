import { type NextRequest } from "next/server"
import { z } from "zod"
import {
  laravelApprovalChainListSchema,
  reorderApprovalChainsSchema,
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

async function handleReorder(request: NextRequest, method: "POST" | "PATCH") {
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "approval-chains:reorder", {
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

  const parsed = reorderApprovalChainsSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data urutan langkah approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/approval-chains/reorder", {
      token: auth.token,
      method,
      body: parsed.data,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat menyusun ulang langkah approval.",
      )
    }

    const parsedList = laravelApprovalChainListSchema.safeParse(await res.json())
    if (!parsedList.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedList.data)
  } catch (error) {
    return handleLaravelException(error)
  }
}

export async function POST(request: NextRequest) {
  return handleReorder(request, "POST")
}

export async function PATCH(request: NextRequest) {
  return handleReorder(request, "PATCH")
}
