import { describe, it, expect, vi, beforeEach } from "vitest"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClientContext, type QueryClient } from "@tanstack/react-query"
import { usePrefetchEmployee } from "./use-prefetch-employee"
import { EMPLOYEE_DETAIL_CACHE_CONFIG } from "./use-employee"
import * as apiModule from "../api/employees.api"
import { employeeKeys } from "../api/employees.api"

describe("usePrefetchEmployee", () => {
  const mockPrefetchQuery = vi.fn()
  const mockQueryClient = {
    prefetchQuery: mockPrefetchQuery,
  } as unknown as QueryClient
  const captured: { current: ReturnType<typeof usePrefetchEmployee> | null } = { current: null }

  function TestHookComponent() {
    captured.current = usePrefetchEmployee()
    return <div data-testid="test-hook" />
  }

  function renderHook(
    client: QueryClient | null = mockQueryClient,
  ): ReturnType<typeof usePrefetchEmployee> {
    captured.current = null
    renderToStaticMarkup(
      client ? (
        <QueryClientContext.Provider value={client}>
          <TestHookComponent />
        </QueryClientContext.Provider>
      ) : (
        <TestHookComponent />
      ),
    )
    const value = captured.current as ReturnType<typeof usePrefetchEmployee> | null
    if (!value) {
      throw new Error("Failed to render TestHookComponent")
    }
    return value
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("memanggil queryClient.prefetchQuery dengan queryKey, queryFn, dan staleTime yang tepat untuk ID valid", async () => {
    const { prefetchEmployee } = renderHook()

    prefetchEmployee("123")

    expect(mockPrefetchQuery).toHaveBeenCalledTimes(1)
    expect(mockPrefetchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: employeeKeys.detail("123"),
        staleTime: EMPLOYEE_DETAIL_CACHE_CONFIG.STALE_TIME,
      }),
    )

    // Test queryFn execution
    const prefetchOptions = mockPrefetchQuery.mock.calls[0][0] as {
      queryFn?: (...args: unknown[]) => unknown
    }
    const sampleEmployee = {
      id: "123",
      employeeNumber: "EMP-00123",
      fullName: "Jane Doe",
      email: "jane@example.com",
      phone: "+62 812 0000",
      department: "Engineering",
      position: "Senior Engineer",
      status: "active" as const,
      hireDate: "2023-01-01",
      isManager: false,
      managerId: null,
      projectId: "proj-1",
    }
    const getEmployeeByIdSpy = vi
      .spyOn(apiModule, "getEmployeeById")
      .mockResolvedValue(sampleEmployee)

    expect(prefetchOptions.queryFn).toBeDefined()
    const controller = new AbortController()
    if (prefetchOptions.queryFn) {
      await prefetchOptions.queryFn({ signal: controller.signal })
    }
    expect(getEmployeeByIdSpy).toHaveBeenCalledWith("123", { signal: controller.signal })
  })

  it("melakukan normalisasi (trim) pada ID sebelum melakukan prefetch", () => {
    const { prefetchEmployee } = renderHook()

    prefetchEmployee("   456   ")

    expect(mockPrefetchQuery).toHaveBeenCalledTimes(1)
    expect(mockPrefetchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: employeeKeys.detail("456"),
        staleTime: EMPLOYEE_DETAIL_CACHE_CONFIG.STALE_TIME,
      }),
    )
  })

  it("mengabaikan pemanggilan prefetch jika ID bernilai kosong, hanya whitespace, null, atau undefined", () => {
    const { prefetchEmployee } = renderHook()

    prefetchEmployee("")
    prefetchEmployee("   ")
    prefetchEmployee(null)
    prefetchEmployee(undefined)

    expect(mockPrefetchQuery).not.toHaveBeenCalled()
  })

  it("no-op secara aman ketika dirender di luar QueryClientProvider", () => {
    const { prefetchEmployee } = renderHook(null)

    expect(() => prefetchEmployee("123")).not.toThrow()
    expect(mockPrefetchQuery).not.toHaveBeenCalled()
  })
})
