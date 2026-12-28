import "server-only"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
  AUTH_CACHE_CONTROL_HEADER,
  AUTH_TOKEN_COOKIE_NAME,
  buildAuthCookieOptions,
  getAuthSessionExpiryReason,
  getRemainingAuthCookieMaxAgeSeconds,
  normalizeIdleTimeoutMinutes,
  parseAuthActivityCookie,
  resolveAuthCookieMaxAgeSeconds,
  serializeAuthActivityCookie,
  type AuthExpiryReason,
} from "@/lib/auth-cookie"

export class ServerAuthError extends Error {
  constructor(
    public reason: AuthExpiryReason = "expired",
    message = "Sesi autentikasi tidak ditemukan atau sudah berakhir.",
  ) {
    super(message)
    this.name = "ServerAuthError"
  }
}

export class ServerUpstreamError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
    this.name = "ServerUpstreamError"
  }
}

export interface AuthCookieSessionMeta {
  expiresAt?: string | null
  idleTimeoutMinutes?: number | null
}

export async function getServerAuthToken(): Promise<string | undefined> {
  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_TOKEN_COOKIE_NAME)?.value
  return token && token.trim().length > 0 ? token : undefined
}

export async function getServerAuthActivityCookie(): Promise<string | undefined> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(AUTH_ACTIVITY_COOKIE_NAME)?.value
  return raw && raw.trim().length > 0 ? raw : undefined
}

function resolveExpiresAtMs(expiresAt?: string | null): number | null {
  if (!expiresAt) return null
  const parsed = Date.parse(expiresAt)
  return Number.isFinite(parsed) ? parsed : null
}

export function setAuthActivityCookie(
  response: NextResponse,
  sessionMeta?: AuthCookieSessionMeta,
  nowMs = Date.now(),
): void {
  const expiresAtMs = resolveExpiresAtMs(sessionMeta?.expiresAt)
  const maxAge = resolveAuthCookieMaxAgeSeconds(sessionMeta?.expiresAt, nowMs)
  const idleTimeoutMinutes = normalizeIdleTimeoutMinutes(sessionMeta?.idleTimeoutMinutes)

  if (maxAge <= 0) {
    clearAuthCookie(response)
    return
  }

  response.cookies.set(
    AUTH_ACTIVITY_COOKIE_NAME,
    serializeAuthActivityCookie({
      lastActivityAt: nowMs,
      expiresAt: expiresAtMs,
      idleTimeoutMinutes,
    }),
    buildAuthCookieOptions(maxAge),
  )
}

/**
 * Menggeser timestamp aktivitas terakhir pada cookie HttpOnly tanpa melampaui absolute cap expiresAt.
 * Aman diabaikan jika cookie aktivitas belum ada (mis. sesi lama atau mock unit test).
 * Menerima `requestStartedAtMs` agar request lambat yang selesai setelah idle/logout tidak
 * menuliskan timestamp lebih baru daripada saat request benar-benar dimulai.
 */
export function touchAuthActivityCookie(
  response: NextResponse,
  rawActivityCookie: string | undefined,
  nowMs = Date.now(),
  requestStartedAtMs = nowMs,
): void {
  const parsed = parseAuthActivityCookie(rawActivityCookie)
  if (!parsed) {
    return
  }

  if (
    getAuthSessionExpiryReason(parsed, nowMs) !== null ||
    getAuthSessionExpiryReason(parsed, requestStartedAtMs) !== null
  ) {
    return
  }

  const effectiveActivityAt = Math.min(nowMs, requestStartedAtMs)
  // Jangan mundurkan lastActivityAt akibat clock skew atau request lama yang selesai belakangan.
  if (effectiveActivityAt < parsed.lastActivityAt) {
    return
  }

  const remainingMaxAge = getRemainingAuthCookieMaxAgeSeconds(parsed, nowMs)
  if (remainingMaxAge <= 0) {
    return
  }

  response.cookies.set(
    AUTH_ACTIVITY_COOKIE_NAME,
    serializeAuthActivityCookie({
      ...parsed,
      lastActivityAt: effectiveActivityAt,
    }),
    buildAuthCookieOptions(remainingMaxAge),
  )
}

export function setAuthCookie(
  response: NextResponse,
  token: string,
  sessionMeta?: AuthCookieSessionMeta,
  nowMs = Date.now(),
): void {
  const maxAge = resolveAuthCookieMaxAgeSeconds(sessionMeta?.expiresAt, nowMs)
  if (maxAge <= 0) {
    clearAuthCookie(response)
    return
  }

  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, token, buildAuthCookieOptions(maxAge))
  setAuthActivityCookie(response, sessionMeta, nowMs)
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, "", buildAuthCookieOptions(0))
  response.cookies.set(AUTH_ACTIVITY_COOKIE_NAME, "", buildAuthCookieOptions(0))
}

export function upstreamAuthHeaders(
  token?: string,
  clientIp?: string | null,
): Record<string, string> {
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
  }
}

export function authErrorResponse(
  status: number,
  code: string,
  message: string,
  details?: unknown,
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
      },
    },
  )
}

export async function extractUpstreamError(
  res: Response,
  fallbackMessage: string,
): Promise<{ status: number; code: string; message: string; details?: unknown }> {
  const fallbackCode =
    res.status === 401
      ? "UNAUTHENTICATED"
      : res.status === 403
        ? "FORBIDDEN"
        : res.status === 422
          ? "VALIDATION_ERROR"
          : res.status === 429
            ? "RATE_LIMITED"
            : "UPSTREAM_ERROR"

  try {
    const json = (await res.json()) as Record<string, unknown>

    if (
      typeof json.error === "object" &&
      json.error !== null &&
      "message" in json.error &&
      typeof (json.error as { message: unknown }).message === "string"
    ) {
      const errObj = json.error as { code?: unknown; message: string; details?: unknown }
      return {
        status: res.status,
        code: typeof errObj.code === "string" ? errObj.code : fallbackCode,
        message: errObj.message,
        ...(errObj.details !== undefined ? { details: errObj.details } : {}),
      }
    }

    if (typeof json.message === "string") {
      return {
        status: res.status,
        code: fallbackCode,
        message: json.message,
        ...(json.errors !== undefined ? { details: json.errors } : {}),
      }
    }
  } catch {
    // Abaikan jika upstream error body bukan JSON valid.
  }

  return {
    status: res.status >= 500 ? 502 : res.status,
    code: fallbackCode,
    message: fallbackMessage,
  }
}

export function isAbortOrTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")
}
