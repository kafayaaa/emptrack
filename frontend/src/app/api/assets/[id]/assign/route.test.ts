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

const assignedAsset = {
  id: "101",
  assetTag: "AST-00101",
  name: "MacBook Pro 14",
  category: "Laptop",
  model: "Apple M3 Pro",
  serialNumber: "LAP-8K29AL1X",
  status: "assigned",
  purchaseDate: "2024-01-15",
  purchaseCost: 28000000,
  assignedToId: "42",
  assignedAt: "2026-12-19",
  assignedTo: {
    id: "42",
    employeeNumber: "EMP-00042",
    fullName: "Dewi Kartika",
    department: "Engineering",
    email: "dewi@emptrack.test",
  },
  notes: null,
}

describe("POST /api/assets/[id]/assign", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("menolak permintaan lintas origin (403 CSRF_FORBIDDEN)", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res.status).toBe(403)
    expect((await res.json()).error.code).toBe("CSRF_FORBIDDEN")
  })

  it("mengembalikan 401 UNAUTHENTICATED jika cookie token tidak ada", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res.status).toBe(401)
  })

  it("mengembalikan 400 INVALID_ID dan 400 INVALID_BODY untuk input tidak valid", async () => {
    const resBadId = await POST(
      new NextRequest("http://localhost:3000/api/assets/bad/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "../traversal" }) },
    )
    expect(resBadId.status).toBe(400)
    expect((await resBadId.json()).error.code).toBe("INVALID_ID")

    const resBadBody = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "not-a-number", notes: "a".repeat(501) }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(resBadBody.status).toBe(400)
    expect((await resBadBody.json()).error.code).toBe("INVALID_BODY")
  })

  it("meneruskan payload numerik dengan no-store dan mengembalikan 200", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: assignedAsset }),
    })
    globalThis.fetch = fetchMock

    const res = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42", notes: "  Untuk onboarding  " }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )

    expect(res.status).toBe(200)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toBe("http://localhost:8000/api/v1/assets/101/assign")
    expect(init.method).toBe("POST")
    expect(init.cache).toBe("no-store")
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(init.body)).toEqual({ employeeId: 42, notes: "Untuk onboarding" })

    const body = await res.json()
    expect(body.status).toBe("assigned")
    expect(body.assignedToId).toBe("42")
  })

  it("meneruskan 422 dari Laravel dan mengembalikan 502/504 pada kegagalan upstream", async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 422,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({
        error: {
          code: "VALIDATION_ERROR",
          message: "Only an available asset can be assigned.",
          details: { status: ["Only an available asset can be assigned."] },
        },
      }),
    })

    const res422 = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res422.status).toBe(422)
    expect((await res422.json()).error.details.status).toBeDefined()

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: { broken: true } }),
    })

    const res502 = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res502.status).toBe(502)
    const err502 = await res502.json()
    expect(err502.error.code).toBe("UPSTREAM_INVALID")
    expect(err502.error.details).toBeUndefined()

    const timeoutErr = new DOMException("Timed out", "TimeoutError")
    globalThis.fetch = vi.fn().mockRejectedValueOnce(timeoutErr)

    const res504 = await POST(
      new NextRequest("http://localhost:3000/api/assets/101/assign", {
        method: "POST",
        body: JSON.stringify({ employeeId: "42" }),
      }),
      { params: Promise.resolve({ id: "101" }) },
    )
    expect(res504.status).toBe(504)
    expect((await res504.json()).error.code).toBe("UPSTREAM_TIMEOUT")
  })
})
