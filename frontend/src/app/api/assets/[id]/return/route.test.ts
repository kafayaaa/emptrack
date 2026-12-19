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

import { POST } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const returnedAsset = {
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

describe("POST /api/assets/[id]/return", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak permintaan lintas origin (403) dan unauthenticated (401)", async () => {
    const resCsrf = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resCsrf.status).toBe(403)

    mockCookieGet.mockReturnValue(undefined)
    const res401 = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res401.status).toBe(401)
  })

  it("mengembalikan 400 INVALID_ID atau INVALID_BODY bila validasi gagal", async () => {
    const resBadId = await POST(
      new NextRequest("http://localhost:3000/api/assets/bad/return", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "../bad" }) },
    )
    expect(resBadId.status).toBe(400)

    const resBadJson = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
        body: "not-json",
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resBadJson.status).toBe(400)
    expect((await resBadJson.json()).error.code).toBe("INVALID_JSON")

    const resLongNotes = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
        body: JSON.stringify({ notes: "x".repeat(501) }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resLongNotes.status).toBe(400)
    expect((await resLongNotes.json()).error.code).toBe("INVALID_BODY")
  })

  it("menerima body kosong maupun catatan pengembalian dengan cache no-store", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: returnedAsset }),
    })
    globalThis.fetch = fetchMock

    const resEmpty = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resEmpty.status).toBe(200)
    expect(resEmpty.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ notes: null })

    const resNotes = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
        body: JSON.stringify({ notes: "  Kondisi mulus  " }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resNotes.status).toBe(200)
    expect(fetchMock.mock.calls[1][1].cache).toBe("no-store")
    expect(fetchMock.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ notes: "Kondisi mulus" })
  })

  it("mengembalikan 504 pada timeout dan 403/404 dari backend", async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 })
    const res404 = await POST(
      new NextRequest("http://localhost:3000/api/assets/999/return", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: "999" }) },
    )
    expect(res404.status).toBe(404)

    globalThis.fetch = vi.fn().mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"))
    const res504 = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/return", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res504.status).toBe(504)
  })
})
