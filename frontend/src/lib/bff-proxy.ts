import "server-only"
import { isIP } from "node:net"
import { NextResponse, type NextRequest } from "next/server"
import { serverEnv } from "@/env.server"
import { AUTH_CACHE_CONTROL_HEADER } from "@/lib/auth-cookie"
import {
  ServerAuthError,
  ServerUpstreamError,
  clearAuthCookie,
  extractUpstreamError,
  getServerAuthActivityCookie,
  getServerAuthToken,
  isAbortOrTimeoutError,
  touchAuthActivityCookie,
  upstreamAuthHeaders,
} from "@/lib/auth-server"
import { env } from "@/lib/env"
import { checkRateLimit, type RateLimitOptions } from "@/lib/rate-limit"

export const MAX_BFF_JSON_BODY_BYTES = 64 * 1024

function getAllowedOrigins(request: NextRequest): Set<string> {
  const allowed = new Set<string>([request.nextUrl.origin])
  try {
    allowed.add(new URL(env.NEXT_PUBLIC_APP_URL).origin)
  } catch {
    // Abaikan jika NEXT_PUBLIC_APP_URL tidak valid (sudah divalidasi envSchema).
  }
  return allowed
}

function parseOrigin(rawValue: string): string | null {
  try {
    const parsed = new URL(rawValue)
    return parsed.origin === "null" ? null : parsed.origin
  } catch {
    return null
  }
}

/**
 * Validasi CSRF berbasis Origin / Sec-Fetch-Site / Referer untuk mutating BFF routes.
 * Mengembalikan NextResponse 403 bila request berasal dari origin berbeda.
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const allowedOrigins = getAllowedOrigins(request)
  const originHeader = request.headers.get("origin")

  if (originHeader !== null) {
    const parsedOrigin = parseOrigin(originHeader.trim())
    if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
      return bffErrorResponse(403, "CSRF_FORBIDDEN", "Permintaan lintas origin tidak diizinkan.")
    }
    return null
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase()
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return bffErrorResponse(403, "CSRF_FORBIDDEN", "Permintaan lintas origin tidak diizinkan.")
  }

  const refererHeader = request.headers.get("referer")
  if (refererHeader !== null) {
    const parsedRefererOrigin = parseOrigin(refererHeader.trim())
    if (!parsedRefererOrigin || !allowedOrigins.has(parsedRefererOrigin)) {
      return bffErrorResponse(403, "CSRF_FORBIDDEN", "Permintaan lintas origin tidak diizinkan.")
    }
  }

  return null
}

/**
 * Membaca request body JSON dengan batas ukuran byte untuk mencegah payload exhaustion.
 */
export async function readJsonBodyWithLimit(
  request: NextRequest,
  maxBytes = MAX_BFF_JSON_BODY_BYTES,
): Promise<{ data: unknown } | { response: NextResponse }> {
  const contentLengthHeader = request.headers.get("content-length")
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader)
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return {
        response: bffErrorResponse(
          413,
          "PAYLOAD_TOO_LARGE",
          `Ukuran body request melebihi batas maksimal ${maxBytes} byte.`,
        ),
      }
    }
  }

  let rawText: string
  const encoder = new TextEncoder()

  if (request.body) {
    const reader = request.body.getReader()
    const chunks: Uint8Array[] = []
    let totalBytes = 0

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          break
        }
        if (value) {
          totalBytes += value.byteLength
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => undefined)
            return {
              response: bffErrorResponse(
                413,
                "PAYLOAD_TOO_LARGE",
                `Ukuran body request melebihi batas maksimal ${maxBytes} byte.`,
              ),
            }
          }
          chunks.push(value)
        }
      }
    } catch {
      return {
        response: bffErrorResponse(
          400,
          "INVALID_JSON",
          "Format body request bukan JSON yang valid.",
        ),
      }
    }

    const merged = new Uint8Array(totalBytes)
    let offset = 0
    for (const chunk of chunks) {
      merged.set(chunk, offset)
      offset += chunk.byteLength
    }
    rawText = new TextDecoder().decode(merged)
  } else {
    try {
      rawText = await request.text()
    } catch {
      return {
        response: bffErrorResponse(
          400,
          "INVALID_JSON",
          "Format body request bukan JSON yang valid.",
        ),
      }
    }

    if (encoder.encode(rawText).byteLength > maxBytes) {
      return {
        response: bffErrorResponse(
          413,
          "PAYLOAD_TOO_LARGE",
          `Ukuran body request melebihi batas maksimal ${maxBytes} byte.`,
        ),
      }
    }
  }

  try {
    return { data: JSON.parse(rawText) }
  } catch {
    return {
      response: bffErrorResponse(400, "INVALID_JSON", "Format body request bukan JSON yang valid."),
    }
  }
}

/**
 * Mengambil IP klien tervalidasi dari header proxy (X-Real-IP atau entry terakhir X-Forwarded-For)
 * agar tidak memicu spoofing header saat diteruskan ke Laravel.
 */
export function getTrustedClientIp(request: NextRequest): string | null {
  const realIp = request.headers.get("x-real-ip")?.trim()
  if (realIp && isIP(realIp) !== 0) {
    return realIp
  }

  const forwardedFor = request.headers.get("x-forwarded-for")
  if (!forwardedFor) {
    return null
  }

  const candidates = forwardedFor
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)

  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const candidate = candidates[i]
    if (candidate && isIP(candidate) !== 0) {
      return candidate
    }
  }

  return null
}

export function enforceBffRateLimit(
  request: NextRequest,
  scope: string,
  options: RateLimitOptions & { keySuffix?: string },
): NextResponse | null {
  const clientIp = getTrustedClientIp(request) ?? "local"
  const key = options.keySuffix
    ? `${scope}:${clientIp}:${options.keySuffix}`
    : `${scope}:${clientIp}`
  const result = checkRateLimit(key, options)

  if (!result.allowed) {
    return bffErrorResponse(
      429,
      "RATE_LIMITED",
      "Terlalu banyak permintaan. Silakan coba beberapa saat lagi.",
      undefined,
      { "Retry-After": String(result.retryAfterSeconds) },
    )
  }

  return null
}

export function bffErrorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    {
      status,
      headers: {
        "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
        ...headers,
      },
    },
  )
}

export interface BffPrivateResponseInit extends Omit<ResponseInit, "headers"> {
  headers?: Record<string, string>
  /** Lewati pembaruan cookie aktivitas untuk request polling latar belakang. */
  skipActivityTouch?: boolean
  /** Timestamp saat request mulai diproses agar respons lambat tidak memajukan idle window. */
  requestStartedAtMs?: number
}

export async function bffPrivateResponse<T>(
  body: T,
  init?: BffPrivateResponseInit,
): Promise<NextResponse> {
  const { skipActivityTouch = false, requestStartedAtMs, headers, ...restInit } = init ?? {}
  const response = NextResponse.json(body, {
    ...restInit,
    headers: {
      "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
      ...headers,
    },
  })
  if (!skipActivityTouch) {
    touchAuthActivityCookie(
      response,
      await getServerAuthActivityCookie(),
      Date.now(),
      requestStartedAtMs,
    )
  }
  return response
}

export async function requireServerAuthToken(): Promise<
  { token: string } | { response: NextResponse }
> {
  const token = await getServerAuthToken()

  if (!token) {
    const response = bffErrorResponse(
      401,
      "UNAUTHENTICATED",
      "Sesi autentikasi tidak ditemukan atau sudah berakhir.",
    )
    clearAuthCookie(response)
    return { response }
  }

  return { token }
}

interface FetchLaravelOptions {
  token: string
  method?: string
  body?: unknown
  timeoutMs?: number
  clientIp?: string | null
}

export async function fetchLaravelBackend(
  pathOrUrl: string | URL,
  { token, method = "GET", body, timeoutMs = 5000, clientIp }: FetchLaravelOptions,
): Promise<Response> {
  const url = pathOrUrl instanceof URL ? pathOrUrl : new URL(pathOrUrl, serverEnv.BACKEND_URL)

  // Selalu no-store agar Data Cache Next.js tidak pernah membagikan respons antar pengguna.
  return fetch(url, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      ...upstreamAuthHeaders(token, clientIp),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
}

interface UpstreamFailureOptions {
  notFoundCode?: string
  notFoundMessage?: string
}

export async function handleLaravelUpstreamFailure(
  res: Response,
  fallbackMessage: string,
  options?: UpstreamFailureOptions,
): Promise<NextResponse> {
  if (res.status === 404) {
    return bffErrorResponse(
      404,
      options?.notFoundCode ?? "NOT_FOUND",
      options?.notFoundMessage ?? fallbackMessage,
    )
  }

  const err = await extractUpstreamError(res, fallbackMessage)
  const response = bffErrorResponse(
    res.status >= 500 ? 502 : err.status,
    res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
    res.status >= 500 ? fallbackMessage : err.message,
    err.details,
  )

  if (res.status === 401) {
    clearAuthCookie(response)
  }

  return response
}

export function handleLaravelException(error: unknown): NextResponse {
  if (error instanceof ServerAuthError) {
    const response = bffErrorResponse(401, "UNAUTHENTICATED", error.message)
    clearAuthCookie(response)
    return response
  }

  if (error instanceof ServerUpstreamError) {
    return bffErrorResponse(error.status, error.code, error.message, error.details)
  }

  if (isAbortOrTimeoutError(error)) {
    return bffErrorResponse(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons.")
  }

  return bffErrorResponse(502, "UPSTREAM_UNREACHABLE", "Backend tidak dapat dihubungi.")
}
