import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const mockCookieGet = vi.fn()

vi.mock("server-only", () => ({}))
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

import { getAssetByIdServer } from "./assets.server"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

describe("getAssetByIdServer (EMPTRACK-180 & EMPTRACK-188)", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const sampleAsset = {
    id: "1",
    assetTag: "AST-00001",
    name: "MacBook Pro 16 M3 Max",
    category: "Laptop",
    model: "M3 Max / 36GB RAM",
    serialNumber: "SN123456",
    status: "available",
    purchaseDate: "2024-03-01",
    purchaseCost: 35000000,
    assignedToId: null,
  }

  it("mengembalikan null jika ID kosong dan melempar ServerAuthError jika cookie tidak tersedia atau 401", async () => {
    expect(await getAssetByIdServer("")).toBeNull()
    expect(await getAssetByIdServer("   ")).toBeNull()

    mockCookieGet.mockReturnValue(undefined)
    await expect(getAssetByIdServer("1")).rejects.toBeInstanceOf(ServerAuthError)

    mockCookieGet.mockReturnValue({ value: "expired-token" })
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Unauthenticated." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    )
    await expect(getAssetByIdServer("1")).rejects.toMatchObject({
      name: "ServerAuthError",
      reason: "expired",
    })
  })

  it("mengembalikan data Asset saat upstream Laravel berhasil dengan cache no-store", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleAsset }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const result = await getAssetByIdServer("1")
    expect(result).toEqual(sampleAsset)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      new URL("/api/v1/assets/1", "http://localhost:8000"),
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: "Bearer test-sanctum-token",
        }),
      }),
    )
  })

  it("mengembalikan null untuk status 404 dan melempar ServerUpstreamError untuk 500/timeout/jaringan", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 }))
    expect(await getAssetByIdServer("999")).toBeNull()

    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Server Error", { status: 500 }))
    await expect(getAssetByIdServer("1")).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 502,
    })

    globalThis.fetch = vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError"))
    await expect(getAssetByIdServer("1")).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 504,
      code: "UPSTREAM_TIMEOUT",
    })

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network connection lost"))
    await expect(getAssetByIdServer("1")).rejects.toBeInstanceOf(ServerUpstreamError)
  })
})
