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

const sampleProject = {
  id: "99",
  projectCode: "PRJ-0099",
  name: "Cloud Migration",
  departmentId: "1",
  status: "active",
  startDate: "2026-01-15",
  department: { id: "1", name: "Engineering", code: "ENG" },
}

describe("/api/projects", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET translates filters and sorting into Spatie QueryBuilder params", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [sampleProject],
          meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/projects?search=Cloud&departmentId=1&status=active&sortBy=startDate&sortOrder=desc",
      ),
    )
    expect(res.status).toBe(200)
    const calledUrl = decodeURIComponent(String(fetchMock.mock.calls[0]?.[0]))
    expect(calledUrl).toContain("pageSize=20")
    expect(calledUrl).toContain("filter[search]=Cloud")
    expect(calledUrl).toContain("filter[departmentId]=1")
    expect(calledUrl).toContain("filter[status]=active")
    expect(calledUrl).toContain("sort=-startDate")
  })

  it("POST creates a project and returns 201", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleProject }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/projects", {
        method: "POST",
        body: JSON.stringify({
          projectCode: "prj-0099",
          name: "Cloud Migration",
          departmentId: "1",
          status: "active",
          startDate: "2026-01-15",
        }),
      }),
    )
    expect(res.status).toBe(201)
    expect((await res.json()).projectCode).toBe("PRJ-0099")
  })
})
