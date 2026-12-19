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

import { GET, PATCH, DELETE } from "./route"
import { resetRateLimitStore } from "@/lib/rate-limit"

const validEmployee = {
  id: "1",
  employeeNumber: "EMP-00001",
  fullName: "Daruna Daruna Oktovian",
  email: "daruna.daruna.oktovian.1@emptrack.test",
  phone: "0849 938 826",
  department: "Engineering",
  position: "Manager",
  status: "active",
  hireDate: "2017-01-18",
  isManager: true,
  managerId: null,
  projectId: "1281",
}

describe("GET /api/employees/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 401 UNAUTHENTICATED jika tidak ada cookie sesi", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const request = new NextRequest("http://localhost:3000/api/employees/1")
    const response = await GET(request, { params: Promise.resolve({ id: "1" }) })
    expect(response.status).toBe(401)
  })

  it("mengembalikan 400 jika ID kosong atau format tidak valid", async () => {
    const reqBlank = new NextRequest("http://localhost:3000/api/employees/%20")
    const resBlank = await GET(reqBlank, { params: Promise.resolve({ id: "   " }) })
    expect(resBlank.status).toBe(400)
    expect((await resBlank.json()).error.code).toBe("INVALID_ID")

    const reqTraversal = new NextRequest("http://localhost:3000/api/employees/path")
    const resTraversal = await GET(reqTraversal, {
      params: Promise.resolve({ id: "../traversal" }),
    })
    expect(resTraversal.status).toBe(400)
    expect((await resTraversal.json()).error.code).toBe("INVALID_ID")
  })

  it("mengembalikan 200 dengan data employee dari Laravel API dan header Cache-Control", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: validEmployee }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    globalThis.fetch = fetchMock

    const request = new NextRequest("http://localhost:3000/api/employees/1")
    const response = await GET(request, { params: Promise.resolve({ id: "1" }) })

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("/api/v1/employees/1", "http://localhost:8000"),
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: "Bearer test-sanctum-token",
        }),
      }),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect(await response.json()).toEqual(validEmployee)
  })

  it("mengembalikan 404, 502, dan 504 sesuai respons upstream Laravel", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 404 }))
    const res404 = await GET(new NextRequest("http://localhost:3000/api/employees/99"), {
      params: Promise.resolve({ id: "99" }),
    })
    expect(res404.status).toBe(404)

    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 500 }))
    const res502 = await GET(new NextRequest("http://localhost:3000/api/employees/1"), {
      params: Promise.resolve({ id: "1" }),
    })
    expect(res502.status).toBe(502)

    const timeoutErr = new DOMException("Timeout", "TimeoutError")
    globalThis.fetch = vi.fn().mockRejectedValue(timeoutErr)
    const res504 = await GET(new NextRequest("http://localhost:3000/api/employees/1"), {
      params: Promise.resolve({ id: "1" }),
    })
    expect(res504.status).toBe(504)
  })
})

describe("PATCH /api/employees/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const updateBody = {
    employeeNumber: "EMP-00001",
    fullName: "Daruna Updated",
    email: "daruna.updated@emptrack.test",
    phone: "+62 812-3456-7890",
    department: "Engineering",
    position: "Frontend Developer",
    status: "active",
    hireDate: "2017-01-18",
    isManager: true,
    managerId: null,
    projectId: "1281",
  }

  it("mengembalikan 400 untuk JSON rusak atau data form tidak valid", async () => {
    const badJsonRes = await PATCH(
      new NextRequest("http://localhost:3000/api/employees/1", {
        method: "PATCH",
        body: "bad-json",
      }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(badJsonRes.status).toBe(400)

    const badBodyRes = await PATCH(
      new NextRequest("http://localhost:3000/api/employees/1", {
        method: "PATCH",
        body: JSON.stringify({ ...updateBody, email: "invalid" }),
      }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(badBodyRes.status).toBe(400)
  })

  it("mengembalikan 409 EMAIL_ALREADY_EXISTS jika email sudah dipakai karyawan lain", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ isUnique: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/employees/1", {
        method: "PATCH",
        body: JSON.stringify(updateBody),
      }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(res.status).toBe(409)
    expect((await res.json()).error.code).toBe("EMAIL_ALREADY_EXISTS")
  })

  it("mengembalikan 200 dengan data terupdate saat upstream Laravel berhasil", async () => {
    const updatedEmployee = {
      ...validEmployee,
      fullName: "Daruna Updated",
      email: updateBody.email,
    }

    globalThis.fetch = vi.fn().mockImplementation((url: URL | string, options?: RequestInit) => {
      if (url.toString().includes("/check-email")) {
        return Promise.resolve(
          new Response(JSON.stringify({ isUnique: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      if (options?.method === "PATCH") {
        return Promise.resolve(
          new Response(JSON.stringify({ data: updatedEmployee }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      return Promise.resolve(new Response(null, { status: 404 }))
    })

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/employees/1", {
        method: "PATCH",
        body: JSON.stringify(updateBody),
      }),
      { params: Promise.resolve({ id: "1" }) },
    )

    expect(res.status).toBe(200)
    expect(res.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect(await res.json()).toEqual(updatedEmployee)
  })
})

describe("DELETE /api/employees/[id]", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan 200 saat Laravel berhasil menghapus dan 404 jika tidak ditemukan", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }))
    const okRes = await DELETE(
      new NextRequest("http://localhost:3000/api/employees/1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "1" }) },
    )
    expect(okRes.status).toBe(200)
    expect(okRes.headers.get("Cache-Control")).toBe("no-store, no-cache, must-revalidate")
    expect((await okRes.json()).success).toBe(true)

    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 404 }))
    const notFoundRes = await DELETE(
      new NextRequest("http://localhost:3000/api/employees/999", { method: "DELETE" }),
      { params: Promise.resolve({ id: "999" }) },
    )
    expect(notFoundRes.status).toBe(404)
  })
})
