import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const mockCookieGet = vi.fn()

vi.mock("server-only", () => ({}))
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

import { getEmployeeByIdServer, isEmployeeEmailUniqueServer } from "./employees.server"

describe("getEmployeeByIdServer", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const sampleEmployee = {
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

  it("mengembalikan null jika ID kosong atau hanya whitespace", async () => {
    expect(await getEmployeeByIdServer("")).toBeNull()
    expect(await getEmployeeByIdServer("   ")).toBeNull()
  })

  it("mengembalikan null jika cookie autentikasi tidak tersedia", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const fetchMock = vi.fn()
    globalThis.fetch = fetchMock

    expect(await getEmployeeByIdServer("1")).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("mengembalikan data Employee saat upstream Laravel berhasil", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleEmployee }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const result = await getEmployeeByIdServer("1")
    expect(result).toEqual(sampleEmployee)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      new URL("/api/v1/employees/1", "http://localhost:8000"),
      expect.objectContaining({
        next: { revalidate: 60 },
        headers: expect.objectContaining({
          Authorization: "Bearer test-sanctum-token",
        }),
      }),
    )
  })

  it("mengembalikan null jika upstream mengembalikan 404 Not Found", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Not Found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    )

    expect(await getEmployeeByIdServer("999999")).toBeNull()
  })

  it("mengembalikan null jika upstream mengembalikan error 500", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response("Server Error", {
        status: 500,
        headers: { "Content-Type": "text/plain" },
      }),
    )

    expect(await getEmployeeByIdServer("1")).toBeNull()
  })

  it("mengembalikan null jika format upstream tidak sesuai skema", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { id: "1" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    expect(await getEmployeeByIdServer("1")).toBeNull()
  })

  it("mengembalikan null saat fetch melempar error timeout atau jaringan", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network error"))
    expect(await getEmployeeByIdServer("1")).toBeNull()
  })
})

describe("isEmployeeEmailUniqueServer", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("mengembalikan false jika email kosong", async () => {
    expect(await isEmployeeEmailUniqueServer("")).toBe(false)
    expect(await isEmployeeEmailUniqueServer("   ")).toBe(false)
  })

  it("mengembalikan true jika backend Laravel menyatakan email unik", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ isUnique: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const result = await isEmployeeEmailUniqueServer("baru@emptrack.test")
    expect(result).toBe(true)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      new URL("/api/v1/employees/check-email?email=baru%40emptrack.test", "http://localhost:8000"),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer test-sanctum-token",
        }),
      }),
    )
  })

  it("mengembalikan false jika backend Laravel menyatakan email sudah digunakan", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ isUnique: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    expect(await isEmployeeEmailUniqueServer("used@emptrack.test")).toBe(false)
  })

  it("meneruskan excludeId saat mode edit", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ isUnique: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const result = await isEmployeeEmailUniqueServer("self@emptrack.test", "5")
    expect(result).toBe(true)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      new URL(
        "/api/v1/employees/check-email?email=self%40emptrack.test&excludeId=5",
        "http://localhost:8000",
      ),
      expect.anything(),
    )
  })

  it("melempar error jika upstream gagal merespons", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response("Error", { status: 500 }))
    await expect(isEmployeeEmailUniqueServer("fail@emptrack.test")).rejects.toThrow()
  })
})
