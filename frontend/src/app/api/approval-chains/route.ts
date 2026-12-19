import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  approvalChainFormSchema,
  approvalChainListQuerySchema,
  laravelApprovalChainItemSchema,
  laravelApprovalChainListSchema,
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

export async function GET(request: NextRequest) {
  const auth = await requireServerAuthToken()
  if ("response" in auth) {
    return auth.response
  }

  const parsed = approvalChainListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  )
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query rantai approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const upstream = new URL("/api/v1/approval-chains", serverEnv.BACKEND_URL)
  if (parsed.data.requestType) {
    upstream.searchParams.set("requestType", parsed.data.requestType)
  }
  if (parsed.data.isActive !== undefined) {
    upstream.searchParams.set("isActive", parsed.data.isActive ? "1" : "0")
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat konfigurasi rantai approval.")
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
  const csrfError = assertSameOrigin(request)
  if (csrfError) {
    return csrfError
  }

  const rateLimitError = enforceBffRateLimit(request, "approval-chains:mutate", {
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

  const parsed = approvalChainFormSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data langkah rantai approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const payload: Record<string, unknown> = {
    name: parsed.data.name,
    requestType: parsed.data.requestType,
    requiredPositionLevel: parsed.data.requiredPositionLevel ?? null,
    requiredRole: parsed.data.requiredRole ?? null,
    isActive: parsed.data.isActive,
  }
  if (parsed.data.stepOrder != null) {
    payload.stepOrder = parsed.data.stepOrder
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/approval-chains", {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat menambahkan langkah rantai approval.",
      )
    }

    const parsedItem = laravelApprovalChainItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
