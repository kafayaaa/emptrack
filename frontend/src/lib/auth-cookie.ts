import { env } from "@/lib/env"

export const AUTH_TOKEN_COOKIE_NAME = "emptrack_auth_token"
export const AUTH_ACTIVITY_COOKIE_NAME = "emptrack_auth_activity"
// Header penanda polling otomatis latar belakang agar endpoint BFF tidak menggeser idle timeout.
export const BACKGROUND_POLL_HEADER = "x-emptrack-background-poll"
// Disinkronkan dengan Sanctum absolute cap default (1440 menit = 24 jam).
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24
// Disinkronkan dengan Sanctum sliding idle timeout default (60 menit).
export const AUTH_IDLE_TIMEOUT_MINUTES = 60
export const AUTH_CACHE_CONTROL_HEADER = "no-store, no-cache, must-revalidate"

export const AUTH_EXPIRY_REASONS = ["expired", "idle", "inactive"] as const
export type AuthExpiryReason = (typeof AUTH_EXPIRY_REASONS)[number]

export interface AuthActivityCookieMeta {
  lastActivityAt: number
  expiresAt: number | null
  idleTimeoutMinutes: number | null
}

export function isAuthExpiryReason(value: string | null | undefined): value is AuthExpiryReason {
  return Boolean(value && (AUTH_EXPIRY_REASONS as readonly string[]).includes(value))
}

/**
 * Memetakan pesan error 401 dari Laravel (EnsureTokenAndUserValid) menjadi reason UI.
 */
export function resolveAuthExpiryReasonFromMessage(message?: string | null): AuthExpiryReason {
  const normalized = (message ?? "").toLowerCase()
  if (normalized.includes("inactivity")) {
    return "idle"
  }
  if (normalized.includes("inactive")) {
    return "inactive"
  }
  return "expired"
}

export function isSecureAuthCookie(): boolean {
  return process.env.NODE_ENV === "production" || env.NEXT_PUBLIC_APP_URL.startsWith("https://")
}

export function buildAuthCookieOptions(maxAge = AUTH_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: isSecureAuthCookie(),
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.max(0, Math.floor(maxAge)),
  }
}

export function resolveAuthCookieMaxAgeSeconds(
  expiresAt?: string | null,
  nowMs = Date.now(),
): number {
  if (!expiresAt) {
    return AUTH_COOKIE_MAX_AGE_SECONDS
  }

  const parsedMs = Date.parse(expiresAt)
  if (!Number.isFinite(parsedMs)) {
    return AUTH_COOKIE_MAX_AGE_SECONDS
  }

  return Math.max(0, Math.floor((parsedMs - nowMs) / 1000))
}

export function normalizeIdleTimeoutMinutes(idleTimeoutMinutes?: number | null): number | null {
  if (idleTimeoutMinutes === undefined) {
    return AUTH_IDLE_TIMEOUT_MINUTES
  }
  if (idleTimeoutMinutes === null || !Number.isFinite(idleTimeoutMinutes)) {
    return null
  }
  const minutes = Math.floor(idleTimeoutMinutes)
  return minutes > 0 ? minutes : null
}

export function serializeAuthActivityCookie(meta: AuthActivityCookieMeta): string {
  const expiresAtPart = meta.expiresAt !== null ? String(Math.floor(meta.expiresAt)) : ""
  const idlePart =
    meta.idleTimeoutMinutes !== null ? String(Math.floor(meta.idleTimeoutMinutes)) : ""
  return `v1:${Math.floor(meta.lastActivityAt)}:${expiresAtPart}:${idlePart}`
}

export function parseAuthActivityCookie(
  rawValue: string | null | undefined,
): AuthActivityCookieMeta | null {
  if (!rawValue) {
    return null
  }

  const parts = rawValue.split(":")
  if (parts.length !== 4 || parts[0] !== "v1") {
    return null
  }

  const lastActivityAt = Number(parts[1])
  if (!Number.isFinite(lastActivityAt) || lastActivityAt <= 0) {
    return null
  }

  const expiresAt = parts[2] === "" ? null : Number(parts[2])
  if (expiresAt !== null && (!Number.isFinite(expiresAt) || expiresAt <= 0)) {
    return null
  }

  const idleTimeoutMinutes = parts[3] === "" ? null : Number(parts[3])
  if (
    idleTimeoutMinutes !== null &&
    (!Number.isFinite(idleTimeoutMinutes) || idleTimeoutMinutes <= 0)
  ) {
    return null
  }

  return {
    lastActivityAt,
    expiresAt,
    idleTimeoutMinutes,
  }
}

export function getAuthSessionExpiryReason(
  meta: AuthActivityCookieMeta,
  nowMs = Date.now(),
): AuthExpiryReason | null {
  if (meta.expiresAt !== null && nowMs >= meta.expiresAt) {
    return "expired"
  }

  if (
    meta.idleTimeoutMinutes !== null &&
    meta.idleTimeoutMinutes > 0 &&
    nowMs - meta.lastActivityAt >= meta.idleTimeoutMinutes * 60_000
  ) {
    return "idle"
  }

  return null
}

export function getRemainingAuthCookieMaxAgeSeconds(
  meta: AuthActivityCookieMeta,
  nowMs = Date.now(),
): number {
  if (meta.expiresAt === null) {
    return AUTH_COOKIE_MAX_AGE_SECONDS
  }
  return Math.max(0, Math.floor((meta.expiresAt - nowMs) / 1000))
}

const REDIRECT_BASE_ORIGIN = "https://emptrack.local"

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

/**
 * Mencegah open redirect dengan memastikan target redirect hanya path internal aplikasi.
 * Menolak control character, backslash, origin berbeda, dan loop ke /login.
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!rawPath || hasControlChar(rawPath)) {
    return fallback
  }

  const trimmed = rawPath.trim()
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback
  }

  let decoded: string
  try {
    decoded = decodeURIComponent(trimmed)
  } catch {
    return fallback
  }

  if (hasControlChar(decoded) || decoded.includes("\\") || decoded.startsWith("//")) {
    return fallback
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed, REDIRECT_BASE_ORIGIN)
  } catch {
    return fallback
  }

  if (
    parsed.origin !== REDIRECT_BASE_ORIGIN ||
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    !parsed.pathname.startsWith("/") ||
    parsed.pathname.startsWith("//") ||
    parsed.pathname.includes("\\") ||
    hasControlChar(parsed.pathname)
  ) {
    return fallback
  }

  const normalizedPathname = parsed.pathname.toLowerCase()
  if (normalizedPathname === "/login" || normalizedPathname.startsWith("/login/")) {
    return fallback
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}

export function buildLoginUrl(options?: {
  redirect?: string | null
  reason?: AuthExpiryReason | null
}): string {
  const params = new URLSearchParams()
  if (options?.reason) {
    params.set("reason", options.reason)
  }
  if (options?.redirect) {
    const safeRedirect = sanitizeRedirectPath(options.redirect, "")
    if (safeRedirect && safeRedirect !== "/login" && !safeRedirect.startsWith("/login?")) {
      params.set("redirect", safeRedirect)
    }
  }
  const query = params.toString()
  return query ? `/login?${query}` : "/login"
}
