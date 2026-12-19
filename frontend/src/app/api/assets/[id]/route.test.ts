import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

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

import { GET, PATCH, DELETE } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const mockAsset = {
  id: "101",
  assetTag: "AST-00101",
  name: "MacBook Pro 14",
  category: "Laptop",
  model: "Apple M3 Pro",
  serialNumber: "LAP-8K29AL1X",
  status: "available",
  purchaseDate: "2024-01-15",
  purchaseCost: 28000000,
  assignedToId: null,
  assignedAt: null,
  assignedTo: null,
  notes: null,
}

describe("GET /api/assets/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 401 UNAUTHENTICATED jika cookie token tidak ditemukan", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await GET(new NextRequest("http://localhost:3000/api/assets/101"), {
      params: Promise.resolve({ id: "101" }),
    })
    expect(res.status).toBe(401)
  })

  it("mengembalikan 400 INVALID_ID jika ID kosong atau path traversal", async () => {
    const resBlank = await GET(new NextRequest("http://localhost:3000/api/assets/ "), {
      params: Promise.resolve({ id: " " }),
    })
    expect(resBlank.status).toBe(400)
    expect((await resBlank.json()).error.code).toBe("INVALID_ID")

    const resTraversal = await GET(new NextRequest("http://localhost:3000/api/assets/path"), {
      params: Promise.resolve({ id: "../traversal" }),
    })
    expect(resTraversal.status).toBe(400)
  })

  it("mengembalikan 404 NOT_FOUND jika aset tidak ditemukan di Laravel API", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })
    const res = await GET(new NextRequest("http://localhost:3000/api/assets/999"), {
      params: Promise.resolve({ id: "999" }),
    })
    expect(res.status).toBe(404)
    expect((await res.json()).error.code).toBe("NOT_FOUND")
  })

  it("mengembalikan 200 dengan data aset dari Laravel API dan header Cache-Control", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockAsset }),
    })

    const res = await GET(new NextRequest("http://localhost:3000/api/assets/101"), {
      params: Promise.resolve({ id: "101" }),
    })

    expect(res.status).toBe(200)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    const json = await res.json()
    expect(json.id).toBe("101")
    expect(json.name).toBe("MacBook Pro 14")
  })
})

describe("PATCH /api/assets/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 400 INVALID_JSON jika body bukan JSON valid", async () => {
    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/assets/101", {
        method: "PATCH",
        body: "not-json",
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe("INVALID_JSON")
  })

  it("berhasil mengupdate aset di Laravel API dan mengembalikan 200", async () => {
    const updated = { ...mockAsset, status: "maintenance", notes: "Sedang diservis" }

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: updated }),
    })

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/assets/101", {
        method: "PATCH",
        body: JSON.stringify({ status: "maintenance", notes: "Sedang diservis" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )

    expect(res.status).toBe(200)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect((await res.json()).status).toBe("maintenance")
  })

  it("tidak membocorkan Zod fieldErrors pada respons 502 UPSTREAM_INVALID (EMPTRACK-189)", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: { invalidShape: true } }),
    })

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/assets/101", {
        method: "PATCH",
        body: JSON.stringify({ status: "maintenance" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )

    expect(res.status).toBe(502)
    const json = await res.json()
    expect(json.error.code).toBe("UPSTREAM_INVALID")
    expect(json.error.details).toBeUndefined()
  })
})

describe("DELETE /api/assets/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("berhasil menghapus aset di Laravel API dan mengembalikan status 204", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 })

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/assets/101", { method: "DELETE" }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res.status).toBe(204)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
  })

  it("mengembalikan 404 NOT_FOUND jika aset tidak ditemukan", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 })

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/assets/999", { method: "DELETE" }),
      { params: Promise.resolve({ id: "999" }) },
    )
    expect(res.status).toBe(404)
    expect((await res.json()).error.code).toBe("NOT_FOUND")
  })
})
