import { describe, it, expect, vi, afterEach } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "./proxy"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
  AUTH_TOKEN_COOKIE_NAME,
  serializeAuthActivityCookie,
} from "@/lib/auth-cookie"

describe("Auth Guard proxy.ts (EMPTRACK-179 & EMPTRACK-188)", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("mengarahkan request tanpa cookie auth pada route terproteksi ke /login dengan query redirect", () => {
    const request = new NextRequest("http://localhost:3000/employees/42?tab=assets")
    const response = proxy(request)

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?redirect=%2Femployees%2F42%3Ftab%3Dassets",
    )
  })

  it("mengizinkan akses ke route terproteksi jika cookie auth ada", () => {
    const request = new NextRequest("http://localhost:3000/dashboard", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123`,
      },
    })
    const response = proxy(request)

    expect(response.status).toBe(200)
    expect(response.headers.get("location")).toBeNull()
  })

  it("mengarahkan pengguna yang sudah login keluar dari /login ke target aman (mencegah open redirect)", () => {
    const safeReq = new NextRequest("http://localhost:3000/login?redirect=%2Fassets", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123`,
      },
    })
    expect(proxy(safeReq).headers.get("location")).toBe("http://localhost:3000/assets")

    const openRedirectReq = new NextRequest("http://localhost:3000/login?redirect=//evil.com", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123`,
      },
    })
    expect(proxy(openRedirectReq).headers.get("location")).toBe("http://localhost:3000/dashboard")
  })

  it("tidak redirect loop saat /login memiliki reason=expired/idle/inactive dan membersihkan cookie stale", () => {
    for (const reason of ["expired", "idle", "inactive"]) {
      const req = new NextRequest(
        `http://localhost:3000/login?reason=${reason}&redirect=%2Fdashboard`,
        {
          headers: {
            cookie: `${AUTH_TOKEN_COOKIE_NAME}=revoked-token; ${AUTH_ACTIVITY_COOKIE_NAME}=v1:1000:2000:60`,
          },
        },
      )
      const response = proxy(req)

      expect(response.status).toBe(200)
      expect(response.headers.get("location")).toBeNull()
      expect(response.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
      expect(response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
    }
  })

  it("mengarahkan ke /login?reason=idle dan menghapus cookie jika idle > 60 menit", () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0)
    vi.useFakeTimers()
    vi.setSystemTime(now)

    const activity = serializeAuthActivityCookie({
      lastActivityAt: now - 61 * 60 * 1000,
      expiresAt: now + 12 * 60 * 60 * 1000,
      idleTimeoutMinutes: 60,
    })

    const request = new NextRequest("http://localhost:3000/dashboard", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123; ${AUTH_ACTIVITY_COOKIE_NAME}=${activity}`,
      },
    })
    const response = proxy(request)

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?reason=idle&redirect=%2Fdashboard",
    )
    expect(response.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("mengarahkan ke /login?reason=expired dari /login maupun protected path jika absolute cap terlewati", () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0)
    vi.useFakeTimers()
    vi.setSystemTime(now)

    const activity = serializeAuthActivityCookie({
      lastActivityAt: now - 5 * 60 * 1000,
      expiresAt: now - 1_000,
      idleTimeoutMinutes: 60,
    })

    const loginReq = new NextRequest("http://localhost:3000/login?redirect=%2Fassets", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123; ${AUTH_ACTIVITY_COOKIE_NAME}=${activity}`,
      },
    })
    const loginRes = proxy(loginReq)
    expect(loginRes.status).toBe(307)
    expect(loginRes.headers.get("location")).toBe(
      "http://localhost:3000/login?reason=expired&redirect=%2Fassets",
    )
    expect(loginRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(loginRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("menggeser cookie aktivitas pada navigasi aktif tanpa melebihi expiresAt, namun melewatkan prefetch", () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0)
    vi.useFakeTimers()
    vi.setSystemTime(now)

    const expiresAt = now + 2 * 60 * 60 * 1000
    const activity = serializeAuthActivityCookie({
      lastActivityAt: now - 10 * 60 * 1000,
      expiresAt,
      idleTimeoutMinutes: 60,
    })

    const activeReq = new NextRequest("http://localhost:3000/employees", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123; ${AUTH_ACTIVITY_COOKIE_NAME}=${activity}`,
      },
    })
    const activeRes = proxy(activeReq)
    expect(activeRes.status).toBe(200)
    const refreshed = activeRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)
    expect(refreshed?.value).toBe(`v1:${now}:${expiresAt}:60`)
    expect(refreshed?.maxAge).toBe(7_200)

    const prefetchReq = new NextRequest("http://localhost:3000/assets", {
      headers: {
        cookie: `${AUTH_TOKEN_COOKIE_NAME}=sanctum-token-123; ${AUTH_ACTIVITY_COOKIE_NAME}=${activity}`,
        "next-router-prefetch": "1",
      },
    })
    const prefetchRes = proxy(prefetchReq)
    expect(prefetchRes.status).toBe(200)
    expect(prefetchRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)).toBeUndefined()
  })

  it("mengizinkan halaman publik / tanpa cookie auth", () => {
    const request = new NextRequest("http://localhost:3000/")
    const response = proxy(request)
    expect(response.status).toBe(200)
  })

  it("melindungi route /profile dan /notifications untuk pengguna belum login (EMPTRACK-199)", () => {
    for (const protectedPath of ["/profile", "/profile?tab=security", "/notifications"]) {
      const request = new NextRequest(`http://localhost:3000${protectedPath}`)
      const response = proxy(request)
      expect(response.status).toBe(307)
      expect(response.headers.get("location")).toBe(
        `http://localhost:3000/login?redirect=${encodeURIComponent(protectedPath)}`,
      )
    }
  })
})
