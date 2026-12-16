import { env } from "@/lib/env"

export const AUTH_TOKEN_COOKIE_NAME = "emptrack_auth_token"
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7
export const AUTH_CACHE_CONTROL_HEADER = "no-store, no-cache, must-revalidate"

export function isSecureAuthCookie(): boolean {
  return process.env.NODE_ENV === "production" || env.NEXT_PUBLIC_APP_URL.startsWith("https://")
}

export function buildAuthCookieOptions(maxAge = AUTH_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: isSecureAuthCookie(),
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  }
}

/**
 * Mencegah open redirect dengan memastikan target redirect hanya path internal aplikasi.
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!rawPath) return fallback
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback
  }
  return trimmed
}
