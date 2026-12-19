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

import { GET, POST } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const mockAsset = {
  id: "1",
  assetTag: "AST-00001",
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

describe("GET /api/assets", () => {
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
    const request = new NextRequest("http://localhost:3000/api/assets")
    const response = await GET(request)
    expect(response.status).toBe(401)
  })

  it("berhasil mengembalikan daftar aset dari Laravel API dengan header no-store", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [mockAsset],
        meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
      }),
    })
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/assets?page=1&pageSize=10")
    const response = await GET(request)

    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(calledUrl.pathname).toBe("/api/v1/assets")
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-sanctum-token",
    )

    const json = await response.json()
    expect(json.data).toHaveLength(1)
    expect(json.data[0].assetTag).toBe("AST-00001")
    expect(json.meta).toEqual({
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    })
  })

  it("meneruskan query search, sort, dan filter Spatie QueryBuilder ke Laravel API", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [mockAsset],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      }),
    })
    globalThis.fetch = fetchMock

    const request = new NextRequest(
      "http://localhost:3000/api/assets?search=MacBook&sortBy=purchaseCost&sortOrder=desc&category=Laptop&status=available",
    )
    await GET(request)

    const [calledUrl] = fetchMock.mock.calls[0] as [URL]
    expect(calledUrl.searchParams.get("sort")).toBe("-purchaseCost")
    expect(calledUrl.searchParams.get("filter[search]")).toBe("MacBook")
    expect(calledUrl.searchParams.get("filter[category]")).toBe("Laptop")
    expect(calledUrl.searchParams.get("filter[status]")).toBe("available")
  })

  it("menangani error query, page out of range, upstream error, dan timeout", async () => {
    const badQueryRes = await GET(new NextRequest("http://localhost:3000/api/assets?page=0"))
    expect(badQueryRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [],
        meta: { page: 5, pageSize: 10, total: 10, totalPages: 1 },
      }),
    })
    const outOfRangeRes = await GET(
      new NextRequest("http://localhost:3000/api/assets?page=5&pageSize=10"),
    )
    expect(outOfRangeRes.status).toBe(404)

    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })
    const err502 = await GET(new NextRequest("http://localhost:3000/api/assets"))
    expect(err502.status).toBe(502)

    globalThis.fetch = vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError"))
    const err504 = await GET(new NextRequest("http://localhost:3000/api/assets"))
    expect(err504.status).toBe(504)
  })
})

describe("POST /api/assets", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const validBody = {
    assetTag: "",
    name: "MacBook Pro 14",
    category: "Laptop",
    model: "Apple M3 Pro",
    serialNumber: "LAP-8K29AL1X",
    status: "available",
    purchaseDate: "2024-01-15",
    purchaseCost: 28000000,
    assignedToId: null,
    notes: "Unit baru",
  }

  it("mengembalikan 400 INVALID_JSON atau INVALID_BODY jika input tidak valid", async () => {
    const badJson = await POST(
      new NextRequest("http://localhost:3000/api/assets", { method: "POST", body: "{" }),
    )
    expect(badJson.status).toBe(400)

    const badBody = await POST(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify({ ...validBody, name: "A" }),
      }),
    )
    expect(badBody.status).toBe(400)
  })

  it("mengirim payload ke POST /api/v1/assets dan mengembalikan 201 saat berhasil", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ data: mockAsset }),
    })

    const response = await POST(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify(validBody),
      }),
    )

    expect(response.status).toBe(201)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    const json = await response.json()
    expect(json.assetTag).toBe("AST-00001")
  })

  it("tidak membocorkan Zod fieldErrors pada respons 502 UPSTREAM_INVALID dan menolak CSRF/payload besar (EMPTRACK-189)", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ data: { id: 123, unexpected: true } }),
    })

    const invalidUpstreamRes = await POST(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify(validBody),
      }),
    )
    expect(invalidUpstreamRes.status).toBe(502)
    const invalidJson = await invalidUpstreamRes.json()
    expect(invalidJson.error.code).toBe("UPSTREAM_INVALID")
    expect(invalidJson.error.details).toBeUndefined()

    const csrfRes = await POST(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { Origin: "https://evil.example" },
        body: JSON.stringify(validBody),
      }),
    )
    expect(csrfRes.status).toBe(403)
    expect((await csrfRes.json()).error.code).toBe("CSRF_FORBIDDEN")

    const hugeRes = await POST(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        body: JSON.stringify({ ...validBody, notes: "x".repeat(65 * 1024) }),
      }),
    )
    expect(hugeRes.status).toBe(413)
    expect((await hugeRes.json()).error.code).toBe("PAYLOAD_TOO_LARGE")
  })
})
