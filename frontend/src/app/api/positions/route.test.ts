import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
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

const samplePosition = {
  id: "10",
  departmentId: "1",
  title: "Backend Developer",
  level: 1,
  department: { id: "1", name: "Engineering", code: "ENG" },
}

describe("/api/positions", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET forwards departmentId, level, and search filters", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [samplePosition],
          meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest("http://localhost:3000/api/positions?departmentId=1&level=1&search=Backend"),
    )
    expect(res.status).toBe(200)
    const calledUrl = String(fetchMock.mock.calls[0]?.[0])
    expect(calledUrl).toContain("pageSize=20")
    expect(calledUrl).toContain("departmentId=1")
    expect(calledUrl).toContain("level=1")
    expect(calledUrl).toContain("search=Backend")
    expect((await res.json()).data[0]).toMatchObject({ id: "10", departmentId: "1" })
  })

  it("POST creates a position with numeric departmentId sent upstream", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: samplePosition }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const res = await POST(
      new NextRequest("http://localhost:3000/api/positions", {
        method: "POST",
        body: JSON.stringify({ departmentId: "1", title: "Backend Developer", level: 1 }),
      }),
    )
    expect(res.status).toBe(201)
    const sentBody = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body))
    expect(sentBody).toEqual({ departmentId: 1, title: "Backend Developer", level: 1 })
  })
})
