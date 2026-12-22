import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

vi.mock("@/env.server", () => ({
  serverEnv: {
    BACKEND_URL: "http://localhost:8000",
  },
}))

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}))

import { cookies } from "next/headers"
import { getCurrentUserServer } from "./auth.server"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

function mockCookieToken(token?: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      name === "emptrack_auth_token" && token ? { name, value: token } : undefined,
  } as unknown as Awaited<ReturnType<typeof cookies>>)
}

const sampleUser = {
  id: "5",
  name: "Dina Sari",
  email: "employee@emptrack.test",
  isActive: true,
  employeeId: "42",
  roles: ["Employee"],
  permissions: ["dashboard.view", "employees.view", "assets.view"],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}

describe("getCurrentUserServer (EMPTRACK-191)", () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    vi.clearAllMocks()
    mockCookieToken("valid-sanctum-token")
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it("melempar ServerAuthError jika cookie auth token tidak ada", async () => {
    mockCookieToken(undefined)
    await expect(getCurrentUserServer()).rejects.toBeInstanceOf(ServerAuthError)
  })

  it("memanggil GET /api/v1/auth/me dengan cache no-store, Bearer token, dan AbortSignal timeout", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleUser }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    global.fetch = fetchMock

    const user = await getCurrentUserServer("tok-direct-1")

    expect(user).toMatchObject({
      id: "5",
      name: "Dina Sari",
      email: "employee@emptrack.test",
      employeeId: "42",
      roles: ["Employee"],
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(String(url)).toBe("http://localhost:8000/api/v1/auth/me")
    expect(init.method).toBe("GET")
    expect(init.cache).toBe("no-store")
    expect(init.signal).toBeDefined()
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-direct-1")
  })

  it("melempar ServerAuthError dengan reason idle saat backend mengembalikan 401 idle timeout", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Session expired due to inactivity." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    )

    await expect(getCurrentUserServer("tok-idle")).rejects.toMatchObject({
      name: "ServerAuthError",
      reason: "idle",
    })
  })

  it("melempar ServerUpstreamError 504 saat request timeout", async () => {
    const timeoutErr = new DOMException("The operation timed out.", "TimeoutError")
    global.fetch = vi.fn().mockRejectedValue(timeoutErr)

    await expect(getCurrentUserServer("tok-timeout")).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 504,
      code: "UPSTREAM_TIMEOUT",
    })
  })

  it("melempar ServerUpstreamError 502 saat format respons backend tidak sesuai schema", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ unexpected: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    await expect(getCurrentUserServer("tok-invalid")).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 502,
      code: "UPSTREAM_INVALID",
    })
  })
})
