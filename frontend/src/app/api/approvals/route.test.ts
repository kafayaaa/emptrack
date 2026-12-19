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

const sampleApproval = {
  id: "10",
  requesterEmployeeId: "42",
  requestType: "asset_assignment",
  targetId: "101",
  status: "pending",
  currentStepOrder: 1,
  payloadSnapshot: {
    requestType: "asset_assignment",
    targetId: "101",
    submittedOnBehalf: false,
    requester: {
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Dina Sari",
      department: "Engineering",
      position: "Developer",
    },
    target: {
      id: "101",
      assetTag: "AST-00101",
      name: "MacBook Pro 14",
      category: "Laptop",
    },
    submittedBy: {
      id: "5",
      name: "Dina Sari",
    },
    details: { reason: "Butuh perangkat kerja" },
  },
  submittedAt: "2026-12-19T10:00:00.000Z",
  completedAt: null,
  canAct: false,
  canCancel: true,
  canReassign: false,
  requester: {
    id: "42",
    employeeNumber: "EMP-00042",
    fullName: "Dina Sari",
    department: "Engineering",
    position: "Developer",
  },
  steps: [],
}

describe("/api/approvals", () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimitStore()
    mockCookieGet.mockReturnValue({ value: "test-sanctum-token" })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it("GET mengembalikan daftar approval terpaginasi", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [sampleApproval],
          meta: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/approvals?tab=pending-my-approval&requestType=asset_assignment&status=pending&page=1&pageSize=15",
      ),
    )

    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].id).toBe("10")
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    const calledUrl = String(vi.mocked(globalThis.fetch).mock.calls[0]?.[0])
    expect(calledUrl).toContain("tab=pending-my-approval")
    expect(calledUrl).toContain("requestType=asset_assignment")
    expect(calledUrl).toContain("status=pending")
  })

  it("GET mengembalikan 401 tanpa cookie auth", async () => {
    mockCookieGet.mockReturnValue(undefined)
    const res = await GET(new NextRequest("http://localhost:3000/api/approvals"))
    expect(res.status).toBe(401)
  })

  it("GET mengembalikan 400 untuk tab tidak valid", async () => {
    const res = await GET(new NextRequest("http://localhost:3000/api/approvals?tab=invalid"))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe("INVALID_QUERY")
  })

  it("POST menolak lintas origin (403 CSRF_FORBIDDEN)", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: JSON.stringify({ requestType: "leave" }),
      }),
    )
    expect(res.status).toBe(403)
  })

  it("POST mewajibkan targetId untuk asset_assignment", async () => {
    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals", {
        method: "POST",
        body: JSON.stringify({ requestType: "asset_assignment", reason: "No target" }),
      }),
    )
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error.code).toBe("INVALID_BODY")
    expect(json.error.details.targetId).toBeDefined()
  })

  it("POST mengirim request valid ke Laravel dan mengembalikan 201", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: sampleApproval }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    )

    const res = await POST(
      new NextRequest("http://localhost:3000/api/approvals", {
        method: "POST",
        body: JSON.stringify({
          requestType: "asset_assignment",
          targetId: "101",
          reason: "Butuh perangkat kerja",
        }),
      }),
    )

    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.id).toBe("10")
    const callInit = vi.mocked(globalThis.fetch).mock.calls[0]?.[1]
    expect(JSON.parse(String(callInit?.body))).toEqual({
      requestType: "asset_assignment",
      targetId: 101,
      reason: "Butuh perangkat kerja",
    })
  })
})
