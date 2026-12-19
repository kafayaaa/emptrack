import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"
import * as serverApi from "@/features/employees/api/employees.server"
import { resetRateLimitStore } from "@/lib/rate-limit"

const mockCookieGet = vi.fn()

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mockCookieGet,
  }),
}))

vi.mock("@/features/employees/api/employees.server", () => ({
  isEmployeeEmailUniqueServer: vi.fn(),
}))

import { GET } from "./route"

describe("GET /api/employees/check-email", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  it("mengembalikan 401 UNAUTHENTICATED jika tidak ada cookie sesi", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const req = new NextRequest(
      "http://localhost:3000/api/employees/check-email?email=baru@perusahaan.com",
    )
    const res = await GET(req)
    expect(res.status).toBe(401)
  })

  it("mengembalikan status 400 jika email tidak ada atau tidak valid", async () => {
    const req = new NextRequest("http://localhost:3000/api/employees/check-email")
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(400)
    expect(json.error.code).toBe("INVALID_QUERY")
  })

  it("mengembalikan status 400 jika format email salah", async () => {
    const req = new NextRequest("http://localhost:3000/api/employees/check-email?email=bukan-email")
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(400)
    expect(json.error.code).toBe("INVALID_QUERY")
  })

  it("mengembalikan status 400 jika excludeId melebihi 50 karakter (EMPTRACK-110)", async () => {
    const longId = "e".repeat(51)
    const req = new NextRequest(
      `http://localhost:3000/api/employees/check-email?email=test@perusahaan.com&excludeId=${longId}`,
    )
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(400)
    expect(json.error.code).toBe("INVALID_QUERY")
  })

  it("mengembalikan { isUnique: true } saat email belum digunakan", async () => {
    vi.mocked(serverApi.isEmployeeEmailUniqueServer).mockResolvedValue(true)

    const req = new NextRequest(
      "http://localhost:3000/api/employees/check-email?email=baru@perusahaan.com",
    )
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ isUnique: true })
    expect(serverApi.isEmployeeEmailUniqueServer).toHaveBeenCalledWith(
      "baru@perusahaan.com",
      undefined,
      "test-sanctum-token",
      null,
    )
  })

  it("mengirim excludeId ke isEmployeeEmailUniqueServer jika disediakan", async () => {
    vi.mocked(serverApi.isEmployeeEmailUniqueServer).mockResolvedValue(true)

    const req = new NextRequest(
      "http://localhost:3000/api/employees/check-email?email=edit@perusahaan.com&excludeId=5",
    )
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ isUnique: true })
    expect(serverApi.isEmployeeEmailUniqueServer).toHaveBeenCalledWith(
      "edit@perusahaan.com",
      "5",
      "test-sanctum-token",
      null,
    )
  })

  it("mengembalikan { isUnique: false } saat email sudah digunakan orang lain", async () => {
    vi.mocked(serverApi.isEmployeeEmailUniqueServer).mockResolvedValue(false)

    const req = new NextRequest(
      "http://localhost:3000/api/employees/check-email?email=used@perusahaan.com",
    )
    const res = await GET(req)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ isUnique: false })
  })

  it("mengembalikan 502 UPSTREAM_UNREACHABLE jika pengecekan ke backend gagal", async () => {
    vi.mocked(serverApi.isEmployeeEmailUniqueServer).mockRejectedValue(new Error("Upstream failed"))

    const req = new NextRequest(
      "http://localhost:3000/api/employees/check-email?email=err@perusahaan.com",
    )
    const res = await GET(req)
    expect(res.status).toBe(502)
  })

  it("membatasi laju check-email sebanyak 20 permintaan per menit dan meneruskan X-Real-IP (EMPTRACK-189)", async () => {
    vi.mocked(serverApi.isEmployeeEmailUniqueServer).mockResolvedValue(true)

    for (let i = 0; i < 20; i += 1) {
      const req = new NextRequest(
        `http://localhost:3000/api/employees/check-email?email=u${i}@perusahaan.com`,
        { headers: { "X-Real-IP": "203.0.113.77" } },
      )
      const res = await GET(req)
      expect(res.status).toBe(200)
    }

    expect(serverApi.isEmployeeEmailUniqueServer).toHaveBeenCalledWith(
      "u0@perusahaan.com",
      undefined,
      "test-sanctum-token",
      "203.0.113.77",
    )

    const limitedRes = await GET(
      new NextRequest("http://localhost:3000/api/employees/check-email?email=u20@perusahaan.com", {
        headers: { "X-Real-IP": "203.0.113.77" },
      }),
    )
    expect(limitedRes.status).toBe(429)
    expect((await limitedRes.json()).error.code).toBe("RATE_LIMITED")
  })
})
