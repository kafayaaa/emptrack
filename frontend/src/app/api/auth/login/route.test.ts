import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"
import { POST } from "./route"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
  AUTH_TOKEN_COOKIE_NAME,
  parseAuthActivityCookie,
} from "@/lib/auth-cookie"
import { resetRateLimitStore } from "@/lib/rate-limit"

vi.mock("@/env.server", () => ({
  serverEnv: {
    BACKEND_URL: "http://localhost:8000",
  },
}))

describe("POST /api/auth/login", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const mockUser = {
    id: "1",
    name: "Admin EmpTrack",
    email: "admin@emptrack.test",
    isActive: true,
    employeeId: "10",
    roles: ["Super Admin"],
    permissions: ["employees.view", "assets.view"],
  }

  it("berhasil login, menyimpan Sanctum token di HttpOnly cookie, dan tidak mengekspos token ke response body", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          token: "sanctum-secret-token-123",
          tokenType: "Bearer",
          user: mockUser,
        },
      }),
    })

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@emptrack.test",
        password: "secret-password",
      }),
    })

    const response = await POST(request)
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")

    const json = await response.json()
    expect(json.user.id).toBe("1")
    expect(json.user.email).toBe("admin@emptrack.test")
    expect(json.token).toBeUndefined()
    expect(JSON.stringify(json)).not.toContain("sanctum-secret-token-123")

    const cookie = response.cookies.get(AUTH_TOKEN_COOKIE_NAME)
    expect(cookie).toBeDefined()
    expect(cookie?.value).toBe("sanctum-secret-token-123")
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.sameSite).toBe("lax")
    expect(cookie?.path).toBe("/")
  })

  it("menyinkronkan maxAge cookie dengan expiresAt dan menyetel cookie aktivitas idle timeout", async () => {
    const now = Date.UTC(2026, 11, 19, 10, 0, 0)
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString()

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          token: "sanctum-synced-token",
          tokenType: "Bearer",
          expiresAt,
          idleTimeoutMinutes: 60,
          user: mockUser,
        },
      }),
    })

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@emptrack.test",
        password: "secret-password",
      }),
    })

    const response = await POST(request)
    expect(response.status).toBe(200)

    const tokenCookie = response.cookies.get(AUTH_TOKEN_COOKIE_NAME)
    expect(tokenCookie?.maxAge).toBe(86_400)

    const activityCookie = response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)
    expect(activityCookie?.httpOnly).toBe(true)
    expect(activityCookie?.maxAge).toBe(86_400)
    expect(parseAuthActivityCookie(activityCookie?.value)).toEqual({
      lastActivityAt: now,
      expiresAt: now + 86_400_000,
      idleTimeoutMinutes: 60,
    })

    vi.useRealTimers()
  })

  it("mengembalikan 400 VALIDATION_ERROR untuk payload email/password tidak valid tanpa memanggil upstream", async () => {
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "bukan-email", password: "" }),
    })

    const response = await POST(request)
    expect(response.status).toBe(400)
    const json = await response.json()
    expect(json.error.code).toBe("VALIDATION_ERROR")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("meneruskan status 401/429 dari backend Laravel dan mengembalikan 504 saat timeout", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: {
          code: "UNAUTHENTICATED",
          message: "Invalid email or password.",
        },
      }),
    })

    const request = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@emptrack.test", password: "wrong" }),
    })

    const response = await POST(request)
    expect(response.status).toBe(401)
    const json = await response.json()
    expect(json.error.code).toBe("UNAUTHENTICATED")
    expect(json.error.message).toBe("Invalid email or password.")

    const timeoutError = new Error("Timeout")
    timeoutError.name = "TimeoutError"
    globalThis.fetch = vi.fn().mockRejectedValue(timeoutError)

    const timeoutResponse = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "admin@emptrack.test", password: "secret" }),
      }),
    )
    expect(timeoutResponse.status).toBe(504)
    expect((await timeoutResponse.json()).error.code).toBe("UPSTREAM_TIMEOUT")
  })

  it("menolak CSRF lintas origin, payload > 64KB, menerapkan rate limiter BFF, dan meneruskan client IP tervalidasi (EMPTRACK-189)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: { code: "UNAUTHENTICATED", message: "Invalid email or password." },
      }),
    })
    globalThis.fetch = fetchMock

    const csrfRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example",
        },
        body: JSON.stringify({ email: "admin@emptrack.test", password: "secret" }),
      }),
    )
    expect(csrfRes.status).toBe(403)
    expect((await csrfRes.json()).error.code).toBe("CSRF_FORBIDDEN")

    const hugeBody = JSON.stringify({
      email: "admin@emptrack.test",
      password: "a".repeat(65 * 1024),
    })
    const oversizedRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: hugeBody,
      }),
    )
    expect(oversizedRes.status).toBe(413)
    expect((await oversizedRes.json()).error.code).toBe("PAYLOAD_TOO_LARGE")

    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        new NextRequest("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": "198.51.100.10, 203.0.113.42",
          },
          body: JSON.stringify({ email: "target@emptrack.test", password: "wrong" }),
        }),
      )
      expect(res.status).toBe(401)
    }

    const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect((firstInit.headers as Record<string, string>)["X-Forwarded-For"]).toBe("203.0.113.42")

    const blockedRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "203.0.113.42",
        },
        body: JSON.stringify({ email: "target@emptrack.test", password: "wrong" }),
      }),
    )
    expect(blockedRes.status).toBe(429)
    expect((await blockedRes.json()).error.code).toBe("RATE_LIMITED")
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy()

    const otherEmailRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "203.0.113.42",
        },
        body: JSON.stringify({ email: "other@emptrack.test", password: "wrong" }),
      }),
    )
    expect(otherEmailRes.status).toBe(401)
  })
})
