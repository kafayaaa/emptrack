import "server-only"
import { NextResponse } from "next/server"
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

export async function bffPrivateResponse<T>(
  body: T,
  init?: Omit<ResponseInit, "headers"> & { headers?: Record<string, string> },
): Promise<NextResponse> {
  const response = NextResponse.json(body, {
    ...init,
    headers: {
      "Cache-Control": AUTH_CACHE_CONTROL_HEADER,
      ...init?.headers,
    },
  })
  touchAuthActivityCookie(response, await getServerAuthActivityCookie())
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
}

export async function fetchLaravelBackend(
  pathOrUrl: string | URL,
  { token, method = "GET", body, timeoutMs = 5000 }: FetchLaravelOptions,
): Promise<Response> {
  const url = pathOrUrl instanceof URL ? pathOrUrl : new URL(pathOrUrl, serverEnv.BACKEND_URL)

  // Selalu no-store agar Data Cache Next.js tidak pernah membagikan respons antar pengguna.
  return fetch(url, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      ...upstreamAuthHeaders(token),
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
