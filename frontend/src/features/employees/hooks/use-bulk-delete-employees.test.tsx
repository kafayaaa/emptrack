import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from "@tanstack/react-query"
import { toast } from "sonner"
import {
  useBulkDeleteEmployees,
  type BulkDeleteMutationContext,
  type BulkDeleteResult,
} from "./use-bulk-delete-employees"
import * as apiModule from "../api/employees.api"
import { employeeKeys } from "../api/employees.api"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { EmployeeListResponse } from "../schema/employee.schema"
import type { Employee } from "../types"

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

interface TestMutationConfig {
  mutationFn: (ids: string[]) => Promise<BulkDeleteResult>
  onMutate: (ids: string[]) => Promise<BulkDeleteMutationContext>
  onSuccess: (data: BulkDeleteResult, ids: string[], context?: BulkDeleteMutationContext) => void
  onError: (error: Error, ids: string[], context?: BulkDeleteMutationContext) => void
  onSettled: (
    data: BulkDeleteResult | undefined,
    error: Error | null,
    ids: string[],
    context?: BulkDeleteMutationContext,
  ) => Promise<void> | void
}

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>()
  return {
    ...actual,
    useState: vi.fn((init) => [typeof init === "function" ? init() : init, vi.fn()]),
    useCallback: vi.fn((fn) => fn),
  }
})

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>()
  return {
    ...actual,
    useMutation: vi.fn(),
    useQueryClient: vi.fn(),
  }
})

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}))

describe("useBulkDeleteEmployees (atomic - EMPTRACK-193)", () => {
  const mockCancelQueries = vi.fn().mockResolvedValue(undefined)
  const mockInvalidateQueries = vi.fn().mockResolvedValue(undefined)
  const mockRemoveQueries = vi.fn()
  const mockGetQueryData = vi.fn()
  const mockGetQueriesData = vi.fn()
  const mockSetQueryData = vi.fn()
  const mockSetQueriesData = vi.fn()
  const mockMutate = vi.fn()
  const mockMutateAsync = vi.fn()

  const dummyEmployee1: Employee = {
    id: "1",
    employeeNumber: "EMP-001",
    fullName: "Budi Santoso",
    email: "budi@test.com",
    phone: "+62 812-1111",
    department: "Engineering",
    position: "Staff",
    status: "active",
    hireDate: "2023-01-15",
    isManager: false,
    managerId: null,
    projectId: "1",
  }

  const dummyEmployee2: Employee = {
    id: "2",
    employeeNumber: "EMP-002",
    fullName: "Siti Rahma",
    email: "siti@test.com",
    phone: "+62 812-2222",
    department: "Product",
    position: "Manager",
    status: "active",
    hireDate: "2022-03-10",
    isManager: true,
    managerId: null,
    projectId: "1",
  }

  const dummyEmployee3: Employee = {
    id: "3",
    employeeNumber: "EMP-003",
    fullName: "Doni Pratama",
    email: "doni@test.com",
    phone: "+62 812-3333",
    department: "Design",
    position: "Staff",
    status: "active",
    hireDate: "2024-05-01",
    isManager: false,
    managerId: null,
    projectId: "1",
  }

  const dummyListResponse: EmployeeListResponse = {
    data: [dummyEmployee1, dummyEmployee2, dummyEmployee3],
    meta: { page: 1, pageSize: 10, total: 3, totalPages: 1 },
  }

  const dummyInfiniteListResponse: InfiniteData<EmployeeListResponse> = {
    pageParams: [1],
    pages: [dummyListResponse],
  }

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useQueryClient).mockReturnValue({
      cancelQueries: mockCancelQueries,
      invalidateQueries: mockInvalidateQueries,
      removeQueries: mockRemoveQueries,
      getQueryData: mockGetQueryData,
      getQueriesData: mockGetQueriesData,
      setQueryData: mockSetQueryData,
      setQueriesData: mockSetQueriesData,
    } as unknown as ReturnType<typeof useQueryClient>)

    vi.mocked(useMutation).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: mockMutateAsync,
      isPending: false,
      isSuccess: false,
      isError: false,
      error: null,
      data: undefined,
      reset: vi.fn(),
    } as unknown as ReturnType<typeof useMutation>)
  })

  it("initializes mutation and returns progress state", () => {
    const hook = useBulkDeleteEmployees()

    expect(useMutation).toHaveBeenCalledTimes(1)
    expect(hook.progress).toEqual({ current: 0, total: 0, percentage: 0 })
    expect(typeof hook.resetProgress).toBe("function")
  })

  it("mutationFn executes single atomic POST bulk-delete request", async () => {
    const bulkSpy = vi
      .spyOn(apiModule, "bulkDeleteEmployees")
      .mockResolvedValue({ success: true, deletedCount: 2 })

    useBulkDeleteEmployees()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const result = await mutationConfig.mutationFn(["1", "2"])

    expect(bulkSpy).toHaveBeenCalledTimes(1)
    expect(bulkSpy).toHaveBeenCalledWith(["1", "2"])
    expect(result).toEqual({
      successfulIds: ["1", "2"],
      failedIds: [],
      total: 2,
      deletedCount: 2,
    })

    bulkSpy.mockRestore()
  })

  it("mutationFn returns empty result without calling API when ids is empty", async () => {
    const bulkSpy = vi.spyOn(apiModule, "bulkDeleteEmployees")

    useBulkDeleteEmployees()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const result = await mutationConfig.mutationFn([])
    expect(bulkSpy).not.toHaveBeenCalled()
    expect(result).toEqual({ successfulIds: [], failedIds: [], total: 0, deletedCount: 0 })

    bulkSpy.mockRestore()
  })

  it("onMutate snapshots lists, infiniteLists, and detail caches before optimistic removal", async () => {
    mockGetQueryData.mockImplementation((key: QueryKey) => {
      if (key[2] === "1") return dummyEmployee1
      if (key[2] === "2") return dummyEmployee2
      return undefined
    })

    mockGetQueriesData.mockImplementation(({ queryKey }: { queryKey: QueryKey }) => {
      if (queryKey[0] === "employees" && queryKey[1] === "list") {
        return [[queryKey, dummyListResponse]]
      }
      if (queryKey[0] === "employees" && queryKey[1] === "infinite-list") {
        return [[queryKey, dummyInfiniteListResponse]]
      }
      return []
    })

    useBulkDeleteEmployees()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const context = await mutationConfig.onMutate(["1", "2"])

    expect(context.previousLists).toBeDefined()
    expect(context.previousInfiniteLists).toBeDefined()
    expect(context.previousDetails).toEqual([
      ["1", dummyEmployee1],
      ["2", dummyEmployee2],
    ])
    expect(mockRemoveQueries).toHaveBeenCalledWith({ queryKey: employeeKeys.detail("1") })
    expect(mockRemoveQueries).toHaveBeenCalledWith({ queryKey: employeeKeys.detail("2") })
  })

  it("onSuccess rolls back only failedIds for partial failure responses", () => {
    useBulkDeleteEmployees()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const listQueryKey = employeeKeys.list({ page: 1 })
    const context: BulkDeleteMutationContext = {
      previousLists: [[listQueryKey, dummyListResponse]],
      previousInfiniteLists: [],
      previousDetails: [
        ["1", dummyEmployee1],
        ["2", dummyEmployee2],
      ],
    }

    mutationConfig.onSuccess(
      { successfulIds: ["1"], failedIds: ["2"], total: 2 },
      ["1", "2"],
      context,
    )

    expect(mockSetQueryData).toHaveBeenCalledWith(listQueryKey, dummyListResponse)
    expect(mockSetQueryData).toHaveBeenCalledWith(employeeKeys.detail("2"), dummyEmployee2)
    expect(mockSetQueryData).not.toHaveBeenCalledWith(employeeKeys.detail("1"), dummyEmployee1)
    expect(mockSetQueriesData).toHaveBeenCalledWith(
      { queryKey: employeeKeys.lists() },
      expect.any(Function),
    )
    expect(toast.warning).toHaveBeenCalled()
  })

  it("onError restores lists and all failed detail cache snapshots", () => {
    const onErrorOption = vi.fn()
    useBulkDeleteEmployees({ onError: onErrorOption })
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const listQueryKey = employeeKeys.list({ page: 1 })
    const context: BulkDeleteMutationContext = {
      previousLists: [[listQueryKey, dummyListResponse]],
      previousInfiniteLists: [],
      previousDetails: [
        ["1", dummyEmployee1],
        ["2", dummyEmployee2],
      ],
    }

    const testError = new Error("Conflict")
    mutationConfig.onError(testError, ["1", "2"], context)

    expect(mockSetQueryData).toHaveBeenCalledWith(listQueryKey, dummyListResponse)
    expect(mockSetQueryData).toHaveBeenCalledWith(employeeKeys.detail("1"), dummyEmployee1)
    expect(mockSetQueryData).toHaveBeenCalledWith(employeeKeys.detail("2"), dummyEmployee2)
    expect(toast.error).toHaveBeenCalledWith(
      "Gagal Mengarsipkan Karyawan",
      expect.objectContaining({ description: "Conflict" }),
    )
    expect(onErrorOption).toHaveBeenCalledWith(testError)
  })

  it("onSettled invalidates employees lists, assetKeys, and dashboard summary", async () => {
    const onSettledOption = vi.fn()
    useBulkDeleteEmployees({ onSettled: onSettledOption })
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    await mutationConfig.onSettled(undefined, null, ["1"], undefined)

    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: employeeKeys.lists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: employeeKeys.infiniteLists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.all })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: dashboardKeys.summary() })
    expect(onSettledOption).toHaveBeenCalled()
  })
})
