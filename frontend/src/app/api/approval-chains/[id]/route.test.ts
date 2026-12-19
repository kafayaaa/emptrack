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

import { DELETE, GET, PATCH } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const sampleChain = {
  id: "1",
  name: "HR Verification",
  requestType: "leave",
  stepOrder: 2,
  requiredPositionLevel: null,
  requiredRole: "HR Staff",
  isActive: true,
}

describe("/api/approval-chains/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET mengembalikan satu langkah chain", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleChain }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await GET(new NextRequest("http://localhost:3000/api/approval-chains/1"), {
      params: Promise.resolve({ id: "1" }),
    })
    expect(res.status).toBe(200)
    expect((await res.json()).name).toBe("HR Verification")
  })

  it("PATCH memperbarui langkah chain", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { ...sampleChain, isActive: false } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/approval-chains/1", {
        method: "PATCH",
        body: JSON.stringify({ isActive: false }),
      }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(res.status).toBe(200)
    expect((await res.json()).isActive).toBe(false)
  })

  it("DELETE mengembalikan 204 tanpa body", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/approval-chains/1", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(res.status).toBe(204)
  })
})
