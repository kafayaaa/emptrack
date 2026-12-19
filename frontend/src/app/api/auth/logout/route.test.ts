import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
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

import { POST } from "./route"

describe("POST /api/auth/logout", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReset()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("merevokasi token ke Laravel jika ada cookie dan menghapus HttpOnly cookie", async () => {
    mockCookieGet.mockReturnValue({ value: "sanctum-token-abc" })

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    })
    globalThis.fetch = fetchMock

    const response = await POST()
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(calledUrl.toString()).toBe("http://localhost:8000/api/v1/auth/logout")
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer sanctum-token-abc",
    )

    const clearedCookie = response.cookies.get(AUTH_TOKEN_COOKIE_NAME)
    expect(clearedCookie?.value).toBe("")
    expect(clearedCookie?.maxAge).toBe(0)
    expect(response.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.maxAge).toBe(0)
  })

  it("tetap menghapus cookie dengan sukses walaupun token tidak ada atau upstream gagal", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    const responseNoToken = await POST()
    expect(responseNoToken.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(responseNoToken.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)

    mockCookieGet.mockReturnValue({ value: "expired-token" })
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network down"))

    const responseUpstreamFail = await POST()
    expect(responseUpstreamFail.status).toBe(200)
    expect(responseUpstreamFail.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.maxAge).toBe(0)
  })
})
