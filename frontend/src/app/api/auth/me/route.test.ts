import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
  AUTH_TOKEN_COOKIE_NAME,
  parseAuthActivityCookie,
} from "@/lib/auth-cookie"

const mockCookieGet = vi.fn()

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mockCookieGet,
  }),
}))

vi.mock("@/env.server", () => ({
  serverEnv: {
    BACKEND_URL: "http://localhost:8000",
  },
}))

import { GET } from "./route"

describe("GET /api/auth/me", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReset()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 401 UNAUTHENTICATED jika cookie token tidak ditemukan", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    const response = await GET()
    expect(response.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()

    const json = await response.json()
    expect(json.error.code).toBe("UNAUTHENTICATED")
    expect(response.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("meneruskan Bearer token dari cookie ke /api/v1/auth/me dan mengembalikan profil user", async () => {
    mockCookieGet.mockReturnValue({ value: "valid-sanctum-token" })

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          id: "5",
          name: "Rina HR",
          email: "rina@emptrack.test",
          isActive: true,
          employeeId: "22",
          roles: ["HR Staff"],
          permissions: ["employees.view"],
        },
      }),
    })
    globalThis.fetch = fetchMock

    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(calledUrl.toString()).toBe("http://localhost:8000/api/v1/auth/me")
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer valid-sanctum-token",
    )

    const json = await response.json()
    expect(json.user.id).toBe("5")
    expect(json.user.roles).toEqual(["HR Staff"])
  })

  it("menghapus cookie dan mengembalikan 401 jika token ditolak backend Laravel", async () => {
    mockCookieGet.mockReturnValue({ value: "revoked-token" })

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: {
          code: "UNAUTHENTICATED",
          message: "Unauthenticated.",
        },
      }),
    })

    const response = await GET()
    expect(response.status).toBe(401)
    expect(response.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("menyinkronkan cookie aktivitas dari meta expiresAt dan idleTimeoutMinutes respons Laravel", async () => {
    const now = Date.UTC(2026, 11, 19, 10, 0, 0)
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const expiresAt = new Date(now + 4 * 60 * 60 * 1000).toISOString()

    mockCookieGet.mockImplementation((name: string) =>
      name === AUTH_TOKEN_COOKIE_NAME ? { value: "valid-sanctum-token" } : undefined,
    )

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          id: "5",
          name: "Rina HR",
          email: "rina@emptrack.test",
          isActive: true,
          employeeId: "22",
          roles: ["HR Staff"],
          permissions: ["employees.view"],
        },
        meta: {
          expiresAt,
          idleTimeoutMinutes: 60,
        },
      }),
    })

    const response = await GET()
    expect(response.status).toBe(200)
    const activityCookie = response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)
    expect(activityCookie?.maxAge).toBe(14_400)
    expect(parseAuthActivityCookie(activityCookie?.value)).toEqual({
      lastActivityAt: now,
      expiresAt: now + 14_400_000,
      idleTimeoutMinutes: 60,
    })

    vi.useRealTimers()
  })
})
