import { describe, it, expect } from "vitest"
import {
  AUTH_COOKIE_MAX_AGE_SECONDS,
  AUTH_IDLE_TIMEOUT_MINUTES,
  buildAuthCookieOptions,
  buildLoginUrl,
  getAuthSessionExpiryReason,
  getRemainingAuthCookieMaxAgeSeconds,
  isAuthExpiryReason,
  normalizeIdleTimeoutMinutes,
  parseAuthActivityCookie,
  resolveAuthCookieMaxAgeSeconds,
  resolveAuthExpiryReasonFromMessage,
  sanitizeRedirectPath,
  serializeAuthActivityCookie,
} from "./auth-cookie"

describe("auth-cookie helpers (EMPTRACK-188)", () => {
  const baseNow = Date.UTC(2026, 11, 19, 10, 0, 0)

  it("menyinkronkan default maxAge ke 24 jam (bukan 7 hari) dan idle timeout 60 menit", () => {
    expect(AUTH_COOKIE_MAX_AGE_SECONDS).toBe(86_400)
    expect(AUTH_IDLE_TIMEOUT_MINUTES).toBe(60)
    expect(buildAuthCookieOptions().maxAge).toBe(86_400)
  })

  it("menghitung maxAge dari expiresAt Laravel dengan aman", () => {
    const inTwoHours = new Date(baseNow + 2 * 60 * 60 * 1000).toISOString()
    expect(resolveAuthCookieMaxAgeSeconds(inTwoHours, baseNow)).toBe(7_200)

    const inPast = new Date(baseNow - 5 * 60 * 1000).toISOString()
    expect(resolveAuthCookieMaxAgeSeconds(inPast, baseNow)).toBe(0)

    expect(resolveAuthCookieMaxAgeSeconds(null, baseNow)).toBe(AUTH_COOKIE_MAX_AGE_SECONDS)
    expect(resolveAuthCookieMaxAgeSeconds(undefined, baseNow)).toBe(AUTH_COOKIE_MAX_AGE_SECONDS)
    expect(resolveAuthCookieMaxAgeSeconds("invalid-date", baseNow)).toBe(
      AUTH_COOKIE_MAX_AGE_SECONDS,
    )
  })

  it("melakukan serialisasi dan parsing cookie aktivitas dengan validasi ketat", () => {
    const meta = {
      lastActivityAt: baseNow,
      expiresAt: baseNow + 86_400_000,
      idleTimeoutMinutes: 60,
    }

    const serialized = serializeAuthActivityCookie(meta)
    expect(serialized).toBe(`v1:${baseNow}:${baseNow + 86_400_000}:60`)
    expect(parseAuthActivityCookie(serialized)).toEqual(meta)

    const noExpiryNoIdle = serializeAuthActivityCookie({
      lastActivityAt: baseNow,
      expiresAt: null,
      idleTimeoutMinutes: null,
    })
    expect(parseAuthActivityCookie(noExpiryNoIdle)).toEqual({
      lastActivityAt: baseNow,
      expiresAt: null,
      idleTimeoutMinutes: null,
    })

    expect(parseAuthActivityCookie("")).toBeNull()
    expect(parseAuthActivityCookie("corrupted")).toBeNull()
    expect(parseAuthActivityCookie("v2:123:456:60")).toBeNull()
    expect(parseAuthActivityCookie("v1:-1::60")).toBeNull()
    expect(parseAuthActivityCookie(`v1:${baseNow}::0`)).toBeNull()
  })

  it("mendeteksi absolute expiry dan sliding idle timeout dengan tepat", () => {
    const meta = {
      lastActivityAt: baseNow,
      expiresAt: baseNow + 2 * 60 * 60 * 1000,
      idleTimeoutMinutes: 60,
    }

    expect(getAuthSessionExpiryReason(meta, baseNow + 59 * 60 * 1000)).toBeNull()
    expect(getAuthSessionExpiryReason(meta, baseNow + 60 * 60 * 1000)).toBe("idle")
    expect(getAuthSessionExpiryReason(meta, baseNow + 2 * 60 * 60 * 1000)).toBe("expired")

    expect(getRemainingAuthCookieMaxAgeSeconds(meta, baseNow + 30 * 60 * 1000)).toBe(5_400)
    expect(getRemainingAuthCookieMaxAgeSeconds(meta, baseNow + 3 * 60 * 60 * 1000)).toBe(0)
  })

  it("menormalisasi idleTimeoutMinutes dan memetakan alasan expiry", () => {
    expect(normalizeIdleTimeoutMinutes(undefined)).toBe(60)
    expect(normalizeIdleTimeoutMinutes(null)).toBeNull()
    expect(normalizeIdleTimeoutMinutes(0)).toBeNull()
    expect(normalizeIdleTimeoutMinutes(45)).toBe(45)

    expect(isAuthExpiryReason("expired")).toBe(true)
    expect(isAuthExpiryReason("idle")).toBe(true)
    expect(isAuthExpiryReason("inactive")).toBe(true)
    expect(isAuthExpiryReason("unknown")).toBe(false)

    expect(resolveAuthExpiryReasonFromMessage("Session expired due to inactivity.")).toBe("idle")
    expect(resolveAuthExpiryReasonFromMessage("Your account is inactive.")).toBe("inactive")
    expect(resolveAuthExpiryReasonFromMessage("Unauthenticated.")).toBe("expired")
  })

  it("membangun URL login aman tanpa open redirect maupun self-redirect ke /login", () => {
    expect(buildLoginUrl()).toBe("/login")
    expect(buildLoginUrl({ reason: "idle", redirect: "/employees/42?tab=assets" })).toBe(
      "/login?reason=idle&redirect=%2Femployees%2F42%3Ftab%3Dassets",
    )
    expect(buildLoginUrl({ reason: "expired", redirect: "//evil.com" })).toBe(
      "/login?reason=expired",
    )
    expect(buildLoginUrl({ reason: "expired", redirect: "/login?reason=idle" })).toBe(
      "/login?reason=expired",
    )
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard")
  })

  it("menolak control character, backslash, origin berbeda, encoding berbahaya, dan loop /login (EMPTRACK-189)", () => {
    const decodedFromQuery = new URL(
      "http://localhost:3000/login?redirect=%2F%09%2Fevil.com",
    ).searchParams.get("redirect")
    expect(sanitizeRedirectPath(decodedFromQuery)).toBe("/dashboard")

    const bypassPayloads = [
      "/\t/evil.com",
      "%2F%09%2Fevil.com",
      "/%09/evil.com",
      "/\r/evil.com",
      "/\n/evil.com",
      "/\0/evil.com",
      "\t/employees",
      "/\\evil.com",
      "/%5cevil.com",
      "/foo\\bar",
      "//evil.com",
      "/%2Fevil.com",
      "https://evil.com",
      "http://evil.com/dashboard",
      "javascript:alert(1)",
      "/login",
      "/login/",
      "/login?reason=idle",
      "/login/callback",
      "/LOGIN?redirect=/dashboard",
    ]

    for (const payload of bypassPayloads) {
      expect(sanitizeRedirectPath(payload)).toBe("/dashboard")
    }

    expect(sanitizeRedirectPath("/employees/42?tab=assets#info")).toBe(
      "/employees/42?tab=assets#info",
    )
    expect(sanitizeRedirectPath(" /dashboard ")).toBe("/dashboard")
  })
})
