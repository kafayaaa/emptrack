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

describe("GET /api/employees", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const mockEmployee = {
    id: "1",
    employeeNumber: "EMP-00001",
    fullName: "Budi Santoso",
    email: "budi.santoso@perusahaan.com",
    phone: "+62 812-3456-7890",
    department: "Engineering",
    position: "Frontend Developer",
    status: "active",
    hireDate: "2024-01-15",
    isManager: false,
    managerId: null,
    projectId: "101",
  }

  it("mengembalikan 401 UNAUTHENTICATED jika cookie token tidak ditemukan", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const request = new NextRequest("http://localhost:3000/api/employees")
    const response = await GET(request)
    expect(response.status).toBe(401)
  })

  it("meneruskan query Spatie QueryBuilder dan header Authorization Bearer ke Laravel API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [mockEmployee],
          meta: { page: 2, pageSize: 10, total: 25, totalPages: 3 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    globalThis.fetch = fetchMock

    const request = new NextRequest(
      "http://localhost:3000/api/employees?page=2&pageSize=10&search=Budi&sortBy=fullName&sortOrder=desc&department=Engineering&isManager=false",
    )
    const response = await GET(request)
    expect(response.status).toBe(200)

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(calledUrl.pathname).toBe("/api/v1/employees")
    expect(calledUrl.searchParams.get("page")).toBe("2")
    expect(calledUrl.searchParams.get("pageSize")).toBe("10")
    expect(calledUrl.searchParams.get("sort")).toBe("-fullName")
    expect(calledUrl.searchParams.get("filter[search]")).toBe("Budi")
    expect(calledUrl.searchParams.get("filter[department]")).toBe("Engineering")
    expect(calledUrl.searchParams.get("filter[isManager]")).toBe("false")
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-sanctum-token",
    )

    const json = await response.json()
    expect(json.data).toHaveLength(1)
    expect(json.meta.total).toBe(25)
  })
})

describe("POST /api/employees", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const validPayload = {
    employeeNumber: "EMP-00100",
    fullName: "Budi Santoso",
    email: "budi.santoso@perusahaan.com",
    phone: "+62 812-3456-7890",
    department: "Engineering",
    position: "Frontend Developer",
    status: "active",
    hireDate: "2024-01-15",
    isManager: false,
    managerId: null,
    projectId: "101",
  }

  it("mengembalikan 400 jika request body bukan JSON yang valid", async () => {
    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: "invalid-json",
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(400)
    const json = await response.json()
    expect(json.error.code).toBe("INVALID_JSON")
  })

  it("mengembalikan 400 jika data tidak memenuhi validasi employeeFormSchema", async () => {
    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify({
        ...validPayload,
        email: "not-an-email",
      }),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(400)
    const json = await response.json()
    expect(json.error.code).toBe("INVALID_BODY")
    expect(json.error.details.email).toBeDefined()
  })

  it("mengembalikan 201 dengan data baru saat upstream Laravel berhasil menyimpan", async () => {
    const upstreamEmployee = {
      id: "999",
      ...validPayload,
    }

    const fetchMock = vi.fn().mockImplementation((url: URL | string, options?: RequestInit) => {
      const urlStr = url.toString()
      if (urlStr.includes("/api/v1/employees/check-email")) {
        return Promise.resolve(
          new Response(JSON.stringify({ isUnique: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      if (options?.method === "POST") {
        return Promise.resolve(
          new Response(JSON.stringify({ data: upstreamEmployee }), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      return Promise.resolve(new Response(null, { status: 404 }))
    })
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(201)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    const json = await response.json()
    expect(json.id).toBe("999")
    expect(json.email).toBe(validPayload.email)
  })

  it("mengembalikan 409 EMAIL_ALREADY_EXISTS jika email sudah digunakan karyawan lain", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ isUnique: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(409)
    const json = await response.json()
    expect(json.error.code).toBe("EMAIL_ALREADY_EXISTS")
  })

  it("mengembalikan 502 jika upstream backend mengembalikan error saat menyimpan", async () => {
    globalThis.fetch = vi.fn().mockImplementation((url: URL | string, options?: RequestInit) => {
      if (url.toString().includes("/check-email")) {
        return Promise.resolve(
          new Response(JSON.stringify({ isUnique: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      if (options?.method === "POST") {
        return Promise.resolve(new Response("Server Error", { status: 500 }))
      }
      return Promise.resolve(new Response(null, { status: 404 }))
    })

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(502)
  })
})
