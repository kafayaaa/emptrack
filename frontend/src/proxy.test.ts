import { describe, it, expect } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "./proxy"
import { AUTH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookie"

describe("Auth Guard proxy.ts (EMPTRACK-179)", () => {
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

  it("mengizinkan halaman publik / tanpa cookie auth", () => {
    const request = new NextRequest("http://localhost:3000/")
    const response = proxy(request)
    expect(response.status).toBe(200)
  })
})
