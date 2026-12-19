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

  it("mengembalikan 201 dengan data baru dalam 1 request tanpa pre-flight check-email", async () => {
    const upstreamEmployee = {
      id: "999",
      ...validPayload,
    }

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: upstreamEmployee }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(201)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect((fetchMock.mock.calls[0][0] as URL).pathname).toBe("/api/v1/employees")
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    const json = await response.json()
    expect(json.id).toBe("999")
    expect(json.email).toBe(validPayload.email)
  })

  it("meneruskan error 422 dari Laravel langsung saat email sudah digunakan karyawan lain", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "The email has already been taken.",
          errors: { email: ["The email has already been taken."] },
        }),
        {
          status: 422,
          headers: { "Content-Type": "application/json" },
        },
      ),
    )
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(422)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const json = await response.json()
    expect(json.error.code).toBe("VALIDATION_ERROR")
    expect(json.error.details.email).toEqual(["The email has already been taken."])
  })

  it("mengembalikan 502 jika upstream backend mengembalikan error saat menyimpan", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Server Error", { status: 500 }))

    const request = new NextRequest("http://localhost:3000/api/employees", {
      method: "POST",
      body: JSON.stringify(validPayload),
      headers: { "Content-Type": "application/json" },
    })

    const response = await POST(request)
    expect(response.status).toBe(502)
  })
})
