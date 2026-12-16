import "server-only"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import {
  AUTH_CACHE_CONTROL_HEADER,
  AUTH_TOKEN_COOKIE_NAME,
  buildAuthCookieOptions,
} from "@/lib/auth-cookie"

export async function getServerAuthToken(): Promise<string | undefined> {
  const cookieStore = await cookies()
  const token = cookieStore.get(AUTH_TOKEN_COOKIE_NAME)?.value
  return token && token.trim().length > 0 ? token : undefined
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, token, buildAuthCookieOptions())
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, "", buildAuthCookieOptions(0))
}

export function upstreamAuthHeaders(token?: string): Record<string, string> {
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
