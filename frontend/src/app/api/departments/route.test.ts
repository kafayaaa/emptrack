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

const sampleDept = {
  id: "1",
  name: "Engineering",
  code: "ENG",
  positionsCount: 7,
  projectsCount: 12,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}

describe("/api/departments", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET forwards pageSize and search params with standardized meta", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [sampleDept],
          meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest("http://localhost:3000/api/departments?page=1&pageSize=20&search=Eng"),
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data[0]).toMatchObject({ id: "1", name: "Engineering", code: "ENG" })
    expect(body.meta).toEqual({ page: 1, pageSize: 20, total: 1, totalPages: 1 })
    const calledUrl = String(fetchMock.mock.calls[0]?.[0])
    expect(calledUrl).toContain("pageSize=20")
    expect(calledUrl).toContain("search=Eng")
  })

  it("POST rejects invalid body with 400 and creates valid department with 201", async () => {
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/departments", {
        method: "POST",
        body: JSON.stringify({ name: "", code: "" }),
      }),
    )
    expect(badRes.status).toBe(400)

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleDept }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/departments", {
        method: "POST",
        body: JSON.stringify({ name: "Engineering", code: "eng" }),
      }),
    )
    expect(okRes.status).toBe(201)
    expect((await okRes.json()).code).toBe("ENG")
  })
})
