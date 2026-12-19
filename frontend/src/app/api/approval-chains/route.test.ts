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

const sampleChain = {
  id: "1",
  name: "Manager Approval",
  requestType: "leave",
  stepOrder: 1,
  requiredPositionLevel: 3,
  requiredRole: "Manager",
  isActive: true,
}

describe("/api/approval-chains", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET mengembalikan daftar langkah rantai approval", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [sampleChain] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await GET(
      new NextRequest("http://localhost:3000/api/approval-chains?requestType=leave&isActive=true"),
    )
    expect(res.status).toBe(200)
    expect((await res.json()).data).toHaveLength(1)
  })

  it("POST menolak langkah tanpa requiredRole maupun requiredPositionLevel", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approval-chains", {
        method: "POST",
        body: JSON.stringify({
          name: "Langkah Kosong",
          requestType: "leave",
          isActive: true,
        }),
      }),
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error.details.requiredRole).toBeDefined()
  })

  it("POST menyimpan langkah valid dan mengembalikan 201", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleChain }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/approval-chains", {
        method: "POST",
        body: JSON.stringify({
          name: "Manager Approval",
          requestType: "leave",
          requiredRole: "Manager",
          requiredPositionLevel: 3,
          isActive: true,
        }),
      }),
    )
    expect(res.status).toBe(201)
    expect((await res.json()).id).toBe("1")
  })
})
