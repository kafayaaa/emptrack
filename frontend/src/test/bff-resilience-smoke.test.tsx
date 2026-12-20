import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AUTH_ACTIVITY_COOKIE_NAME, AUTH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookie"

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

import { POST as loginPost } from "@/app/api/auth/login/route"
import { GET as meGet } from "@/app/api/auth/me/route"
import { POST as logoutPost } from "@/app/api/auth/logout/route"
import { GET as employeesGet } from "@/app/api/employees/route"
import { GET as employeeByIdGet } from "@/app/api/employees/[id]/route"
import { GET as checkEmailGet } from "@/app/api/employees/check-email/route"
import { GET as assetsGet, POST as assetsPost } from "@/app/api/assets/route"
import { GET as assetByIdGet } from "@/app/api/assets/[id]/route"
import { proxy } from "@/proxy"
import { EmployeeForm } from "@/features/employees/components/employee-form"
import { AssetForm } from "@/features/assets/components/asset-form"

describe("BFF 5s Timeout Guard, Double-Submit UI & E2E Smoke Suite (EMPTRACK-181)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "smoke-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 504 UPSTREAM_TIMEOUT di seluruh BFF endpoints saat AbortSignal.timeout(5000) terpicu (>5s)", async () => {
    const timeoutSpy = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() =>
        AbortSignal.abort(
          new DOMException("The operation was aborted due to timeout", "TimeoutError"),
        ),
      )

    globalThis.fetch = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        if (init?.signal?.aborted) {
          reject(init.signal.reason)
        }
      })
    })

    const responses = await Promise.all([
      loginPost(
        new NextRequest("http://localhost:3000/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: "admin@emptrack.test", password: "password123" }),
        }),
      ),
      meGet(),
      employeesGet(new NextRequest("http://localhost:3000/api/employees")),
      employeeByIdGet(new NextRequest("http://localhost:3000/api/employees/1"), {
        params: Promise.resolve({ id: "1" }),
      }),
      checkEmailGet(
        new NextRequest("http://localhost:3000/api/employees/check-email?email=a@emptrack.test"),
      ),
      assetsGet(new NextRequest("http://localhost:3000/api/assets")),
      assetByIdGet(new NextRequest("http://localhost:3000/api/assets/1"), {
        params: Promise.resolve({ id: "1" }),
      }),
    ])

    expect(timeoutSpy).toHaveBeenCalledTimes(7)
    for (const call of timeoutSpy.mock.calls) {
      expect(call[0]).toBe(5000)
    }

    for (const response of responses) {
      expect(response.status).toBe(504)
      const json = await response.json()
      expect(json.error.code).toBe("UPSTREAM_TIMEOUT")
    }
  })

  it("menonaktifkan seluruh tombol aksi mutasi UI saat isSubmitting=true untuk mencegah double-submit", () => {
    const queryClient = new QueryClient()
    const employeeFormHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <EmployeeForm onSubmit={vi.fn()} isSubmitting={true} />
      </QueryClientProvider>,
    )
    expect(employeeFormHtml).toContain("disabled")
    expect(employeeFormHtml).toContain('aria-busy="true"')
    expect(employeeFormHtml).toContain("Menyimpan...")

    const assetFormHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AssetForm onSubmit={vi.fn()} isSubmitting={true} />
      </QueryClientProvider>,
    )
    expect(assetFormHtml).toContain("disabled")
    expect(assetFormHtml).toContain('aria-busy="true"')
    expect(assetFormHtml).toContain("Menyimpan...")
  })

  it("menjalankan smoke test alur penuh: unauthenticated redirect -> login cookie -> protected proxy -> BFF CRUD -> logout", async () => {
    // 1. Belum login: proxy mengarahkan ke /login
    const unauthDashboard = proxy(new NextRequest("http://localhost:3000/dashboard"))
    expect(unauthDashboard.status).toBe(307)
    expect(unauthDashboard.headers.get("location")).toContain("/login?redirect=%2Fdashboard")

    // 2. Login via BFF: menyetel HttpOnly cookie & tidak membocorkan token
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            token: "live-sanctum-token",
            tokenType: "Bearer",
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            idleTimeoutMinutes: 60,
            user: {
              id: 1,
              name: "Super Admin",
              email: "admin@emptrack.test",
              isActive: true,
              employeeId: 1,
              roles: ["Super Admin"],
              permissions: ["employees.view", "assets.view", "assets.create", "dashboard.view"],
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const loginRes = await loginPost(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: "admin@emptrack.test", password: "secret" }),
      }),
    )
    expect(loginRes.status).toBe(200)
    const tokenCookie = loginRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)
    expect(tokenCookie?.value).toBe("live-sanctum-token")
    expect(tokenCookie?.httpOnly).toBe(true)
    const activityCookie = loginRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)
    expect(activityCookie?.httpOnly).toBe(true)

    // 3. Sudah login: proxy mengizinkan akses /dashboard & /assets
    const authDashboard = proxy(
      new NextRequest("http://localhost:3000/dashboard", {
        headers: { cookie: `${AUTH_TOKEN_COOKIE_NAME}=${tokenCookie!.value}` },
      }),
    )
    expect(authDashboard.status).toBe(200)

    // 4. BFF meneruskan Bearer token ke Laravel API untuk create asset
    mockCookieGet.mockReturnValue({ value: tokenCookie!.value })
    const createAssetFetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "10",
            assetTag: "AST-00010",
            name: "ThinkPad X1",
            category: "Laptop",
            model: "Gen 12",
            serialNumber: "SN-SMOKE-10",
            status: "available",
            purchaseDate: "2026-01-10",
            purchaseCost: 25000000,
            assignedToId: null,
            assignedAt: null,
            assignedTo: null,
            notes: null,
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = createAssetFetch

    const createAssetRes = await assetsPost(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify({
          assetTag: "",
          name: "ThinkPad X1",
          category: "Laptop",
          model: "Gen 12",
          serialNumber: "SN-SMOKE-10",
          status: "available",
          purchaseDate: "2026-01-10",
          purchaseCost: 25000000,
          assignedToId: null,
          notes: "",
        }),
      }),
    )
    expect(createAssetRes.status).toBe(201)
    expect(
      (createAssetFetch.mock.calls[0]?.[1]?.headers as Record<string, string>).Authorization,
    ).toBe("Bearer live-sanctum-token")

    // 5. Logout via BFF: menghapus HttpOnly cookie
    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 200 }))
    const logoutRes = await logoutPost(
      new NextRequest("http://localhost:3000/api/auth/logout", { method: "POST" }),
    )
    expect(logoutRes.status).toBe(200)
    expect(logoutRes.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
    expect(logoutRes.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })
})
