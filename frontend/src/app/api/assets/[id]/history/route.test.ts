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

import { GET } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const historyPayload = {
  data: [
    {
      id: "12",
      assetId: "101",
      employeeId: "42",
      assignedById: "3",
      assignedAt: "2026-12-10T08:00:00.000000Z",
      returnedAt: null,
      employeeSnapshot: {
        id: "42",
        employeeNumber: "EMP-00042",
        fullName: "Dewi Kartika",
        department: "Engineering",
        position: "Backend Engineer",
        email: "dewi@emptrack.test",
      },
      assetSnapshot: {
        id: "101",
        assetTag: "AST-00101",
        name: "MacBook Pro 14",
        category: "Laptop",
        model: "M3 Pro",
        serialNumber: "LAP-8K29AL1X",
      },
      assignedBySnapshot: {
        id: "3",
        name: "Budi Inventory",
        email: "budi@emptrack.test",
      },
      notes: "Checkout note",
      returnNotes: null,
      createdAt: "2026-12-10T08:00:00.000000Z",
    },
    {
      // Baris hasil seeder: ID numerik pada snapshot, assignedBySnapshot null, email/notes ter-mask
      id: "11",
      assetId: "101",
      employeeId: "15",
      assignedById: null,
      assignedAt: "2025-05-01T08:00:00.000000Z",
      returnedAt: "2026-12-01T10:00:00.000000Z",
      employeeSnapshot: {
        id: 15,
        employeeNumber: "EMP-00015",
        fullName: "Raka Pratama",
        department: "Product",
        position: "Product Manager",
      },
      assetSnapshot: {
        id: 101,
        assetTag: "AST-00101",
        name: "MacBook Pro 14",
        category: "Laptop",
        model: "M3 Pro",
        serialNumber: "LAP-8K29AL1X",
      },
      assignedBySnapshot: null,
    },
  ],
  meta: {
    page: 1,
    pageSize: 10,
    total: 2,
    totalPages: 1,
  },
}

describe("GET /api/assets/[id]/history", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 401 jika tidak terautentikasi", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await GET(new NextRequest("http://localhost:3000/api/assets/101/history"), {
      params: Promise.resolve({ id: "101" }),
    })
    expect(res.status).toBe(401)
  })

  it("mengembalikan 400 untuk ID atau query tidak valid", async () => {
    const resBadId = await GET(new NextRequest("http://localhost:3000/api/assets/bad/history"), {
      params: Promise.resolve({ id: "../traversal" }),
    })
    expect(resBadId.status).toBe(400)
    expect((await resBadId.json()).error.code).toBe("INVALID_ID")

    const resBadQuery = await GET(
      new NextRequest("http://localhost:3000/api/assets/101/history?page=0&pageSize=101"),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resBadQuery.status).toBe(400)
    expect((await resBadQuery.json()).error.code).toBe("INVALID_QUERY")
  })

  it("memvalidasi snapshot string & numerik, assignedBySnapshot null, dan field masked dengan no-store", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => historyPayload,
    })
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest("http://localhost:3000/api/assets/101/history?page=1&pageSize=10"),
      { params: Promise.resolve({ id: "101" }) },
    )

    expect(res.status).toBe(200)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe("http://localhost:8000/api/v1/assets/101/history?page=1&pageSize=10")
    expect(init.cache).toBe("no-store")
    expect(init.signal).toBeInstanceOf(AbortSignal)

    const body = await res.json()
    expect(body.data).toHaveLength(2)
    expect(body.data[1].employeeSnapshot.id).toBe("15")
    expect(body.data[1].assetSnapshot.id).toBe("101")
    expect(body.data[1].assignedBySnapshot).toBeNull()
  })

  it("mengembalikan 404 PAGE_OUT_OF_RANGE bila halaman melebihi totalPages", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [],
        meta: { page: 5, pageSize: 10, total: 2, totalPages: 1 },
      }),
    })

    const res = await GET(
      new NextRequest("http://localhost:3000/api/assets/101/history?page=5&pageSize=10"),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res.status).toBe(404)
    expect((await res.json()).error.code).toBe("PAGE_OUT_OF_RANGE")
  })

  it("mengembalikan 502 untuk payload upstream tidak valid dan 504 pada timeout", async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: "invalid", meta: {} }),
    })

    const res502 = await GET(new NextRequest("http://localhost:3000/api/assets/101/history"), {
      params: Promise.resolve({ id: "101" }),
    })
    expect(res502.status).toBe(502)

    globalThis.fetch = vi.fn().mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"))
    const res504 = await GET(new NextRequest("http://localhost:3000/api/assets/101/history"), {
      params: Promise.resolve({ id: "101" }),
    })
    expect(res504.status).toBe(504)
  })
})
