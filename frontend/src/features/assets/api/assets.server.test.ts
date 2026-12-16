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

describe("getAssetByIdServer (EMPTRACK-180)", () => {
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

  it("mengembalikan null jika ID kosong atau cookie tidak tersedia", async () => {
    expect(await getAssetByIdServer("")).toBeNull()
    expect(await getAssetByIdServer("   ")).toBeNull()

    mockCookieGet.mockReturnValue(undefined)
    expect(await getAssetByIdServer("1")).toBeNull()
  })

  it("mengembalikan data Asset saat upstream Laravel berhasil", async () => {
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
        next: { revalidate: 60 },
        headers: expect.objectContaining({
          Authorization: "Bearer test-sanctum-token",
        }),
      }),
    )
  })

  it("mengembalikan null jika upstream mengembalikan status 404 atau 500", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 }))
    expect(await getAssetByIdServer("999")).toBeNull()
  })

  it("mengembalikan null saat fetch melempar network exception", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network connection lost"))
    expect(await getAssetByIdServer("1")).toBeNull()
  })
})
