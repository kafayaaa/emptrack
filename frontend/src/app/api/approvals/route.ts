import { type NextRequest } from "next/server"
import { z } from "zod"
import { serverEnv } from "@/env.server"
import {
  approvalListQuerySchema,
  laravelApprovalItemSchema,
  laravelApprovalListSchema,
  submitApprovalRequestSchema,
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

  const parsed = approvalListQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_QUERY",
      "Parameter query pengajuan approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const { tab, requestType, status, page, pageSize } = parsed.data
  const upstream = new URL("/api/v1/approvals", serverEnv.BACKEND_URL)
  upstream.searchParams.set("tab", tab)
  upstream.searchParams.set("page", String(page))
  upstream.searchParams.set("pageSize", String(pageSize))

  if (requestType) {
    upstream.searchParams.set("requestType", requestType)
  }
  if (status) {
    upstream.searchParams.set("status", status)
  }

  try {
    const res = await fetchLaravelBackend(upstream, {
      token: auth.token,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(res, "Gagal memuat daftar pengajuan approval.")
    }

    const parsedList = laravelApprovalListSchema.safeParse(await res.json())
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

  const rateLimitError = enforceBffRateLimit(request, "approvals:mutate", {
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

  const parsed = submitApprovalRequestSchema.safeParse(bodyResult.data)
  if (!parsed.success) {
    return bffErrorResponse(
      400,
      "INVALID_BODY",
      "Data pengajuan approval tidak valid.",
      z.flattenError(parsed.error).fieldErrors,
    )
  }

  const payload: Record<string, unknown> = {
    requestType: parsed.data.requestType,
  }
  if (parsed.data.requesterEmployeeId) {
    payload.requesterEmployeeId = Number(parsed.data.requesterEmployeeId)
  }
  if (parsed.data.targetId) {
    payload.targetId = Number(parsed.data.targetId)
  }
  if (parsed.data.payload) {
    payload.payload = parsed.data.payload
  }
  if (parsed.data.reason !== null && parsed.data.reason !== undefined) {
    payload.reason = parsed.data.reason
  }
  if (parsed.data.notes !== null && parsed.data.notes !== undefined) {
    payload.notes = parsed.data.notes
  }

  try {
    const res = await fetchLaravelBackend("/api/v1/approvals", {
      token: auth.token,
      method: "POST",
      body: payload,
      clientIp: getTrustedClientIp(request),
    })

    if (!res.ok) {
      return handleLaravelUpstreamFailure(
        res,
        "Backend mengembalikan error saat mengirim pengajuan approval.",
      )
    }

    const parsedItem = laravelApprovalItemSchema.safeParse(await res.json())
    if (!parsedItem.success) {
      return bffErrorResponse(502, "UPSTREAM_INVALID", "Format data backend tidak sesuai.")
    }

    return await bffPrivateResponse(parsedItem.data.data, { status: 201 })
  } catch (error) {
    return handleLaravelException(error)
  }
}
