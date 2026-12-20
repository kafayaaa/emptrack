import { describe, it, expect, vi, beforeEach } from "vitest"
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  useBulkDeleteAssets,
  type BulkDeleteAssetMutationContext,
  type BulkDeleteAssetResult,
} from "./use-bulk-delete-assets"
import * as apiModule from "../api/assets.api"
import { assetKeys } from "../api/assets.api"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { AssetListResponse } from "../schema/asset.schema"
import type { Asset } from "../types"

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

interface TestMutationConfig {
  mutationFn: (ids: string[]) => Promise<BulkDeleteAssetResult>
  onMutate: (ids: string[]) => Promise<BulkDeleteAssetMutationContext>
  onSuccess: (
    data: BulkDeleteAssetResult,
    ids: string[],
    context?: BulkDeleteAssetMutationContext,
  ) => void
  onError: (error: Error, ids: string[], context?: BulkDeleteAssetMutationContext) => void
  onSettled: (
    data: BulkDeleteAssetResult | undefined,
    error: Error | null,
    ids: string[],
    context?: BulkDeleteAssetMutationContext,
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

describe("useBulkDeleteAssets (atomic - EMPTRACK-193)", () => {
  const mockCancelQueries = vi.fn().mockResolvedValue(undefined)
  const mockInvalidateQueries = vi.fn().mockResolvedValue(undefined)
  const mockRemoveQueries = vi.fn()
  const mockGetQueryData = vi.fn()
  const mockGetQueriesData = vi.fn()
  const mockSetQueryData = vi.fn()
  const mockSetQueriesData = vi.fn()
  const mockMutate = vi.fn()
  const mockMutateAsync = vi.fn()

  const dummyAsset1: Asset = {
    id: "1",
    assetTag: "AST-00001",
    name: "MacBook Pro 16",
    category: "Laptop",
    model: "Apple M3 Pro",
    serialNumber: "SN1",
    status: "available",
    purchaseDate: "2024-01-01",
    purchaseCost: 35000000,
    assignedToId: null,
  }

  const dummyAsset2: Asset = {
    id: "2",
    assetTag: "AST-00002",
    name: "Dell Monitor",
    category: "Monitor",
    model: "U2723QE",
    serialNumber: "SN2",
    status: "available",
    purchaseDate: "2024-01-02",
    purchaseCost: 8000000,
    assignedToId: null,
  }

  const dummyListResponse: AssetListResponse = {
    data: [dummyAsset1, dummyAsset2],
    meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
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
    const hook = useBulkDeleteAssets()

    expect(useMutation).toHaveBeenCalledTimes(1)
    expect(hook.progress).toEqual({ current: 0, total: 0, percentage: 0 })
    expect(typeof hook.resetProgress).toBe("function")
  })

  it("mutationFn handles empty array without calling API", async () => {
    const bulkSpy = vi.spyOn(apiModule, "bulkDeleteAssets")
    useBulkDeleteAssets()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const result = await mutationConfig.mutationFn([])
    expect(bulkSpy).not.toHaveBeenCalled()
    expect(result).toEqual({ successfulIds: [], failedIds: [], total: 0, deletedCount: 0 })
    bulkSpy.mockRestore()
  })

  it("mutationFn executes single atomic POST bulk-delete request", async () => {
    const bulkSpy = vi
      .spyOn(apiModule, "bulkDeleteAssets")
      .mockResolvedValue({ success: true, deletedCount: 2 })

    useBulkDeleteAssets()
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

  it("onMutate snapshots lists and detail caches before optimistic removal", async () => {
    mockGetQueryData.mockImplementation((key: QueryKey) => {
      if (key[2] === "1") return dummyAsset1
      if (key[2] === "2") return dummyAsset2
      return undefined
    })
    mockGetQueriesData.mockReturnValue([[assetKeys.lists(), dummyListResponse]])

    useBulkDeleteAssets()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const context = await mutationConfig.onMutate(["1", "2"])

    expect(context.previousLists).toBeDefined()
    expect(context.previousDetails).toEqual([
      ["1", dummyAsset1],
      ["2", dummyAsset2],
    ])
    expect(mockRemoveQueries).toHaveBeenCalledWith({ queryKey: assetKeys.detail("1") })
    expect(mockRemoveQueries).toHaveBeenCalledWith({ queryKey: assetKeys.detail("2") })
  })

  it("onSuccess rolls back only failedIds for partial failure responses", () => {
    useBulkDeleteAssets()
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const listQueryKey = assetKeys.list({ page: 1 })
    const context: BulkDeleteAssetMutationContext = {
      previousLists: [[listQueryKey, dummyListResponse]],
      previousDetails: [
        ["1", dummyAsset1],
        ["2", dummyAsset2],
      ],
    }

    mutationConfig.onSuccess(
      { successfulIds: ["1"], failedIds: ["2"], total: 2 },
      ["1", "2"],
      context,
    )

    expect(mockSetQueryData).toHaveBeenCalledWith(listQueryKey, dummyListResponse)
    expect(mockSetQueryData).toHaveBeenCalledWith(assetKeys.detail("2"), dummyAsset2)
    expect(mockSetQueryData).not.toHaveBeenCalledWith(assetKeys.detail("1"), dummyAsset1)
    expect(toast.warning).toHaveBeenCalled()
  })

  it("onError restores lists and detail cache snapshots on atomic failure", () => {
    const onErrorOption = vi.fn()
    useBulkDeleteAssets({ onError: onErrorOption })
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    const listQueryKey = assetKeys.list({ page: 1 })
    const context: BulkDeleteAssetMutationContext = {
      previousLists: [[listQueryKey, dummyListResponse]],
      previousDetails: [
        ["1", dummyAsset1],
        ["2", dummyAsset2],
      ],
    }

    const testError = new Error("Assigned asset conflict")
    mutationConfig.onError(testError, ["1", "2"], context)

    expect(mockSetQueryData).toHaveBeenCalledWith(listQueryKey, dummyListResponse)
    expect(mockSetQueryData).toHaveBeenCalledWith(assetKeys.detail("1"), dummyAsset1)
    expect(mockSetQueryData).toHaveBeenCalledWith(assetKeys.detail("2"), dummyAsset2)
    expect(toast.error).toHaveBeenCalledWith(
      "Gagal Mengarsipkan Aset Terpilih",
      expect.objectContaining({ description: "Assigned asset conflict" }),
    )
    expect(onErrorOption).toHaveBeenCalledWith(testError)
  })

  it("onSettled invalidates asset lists and dashboard summary", async () => {
    const onSettledOption = vi.fn()
    useBulkDeleteAssets({ onSettled: onSettledOption })
    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as unknown as TestMutationConfig

    await mutationConfig.onSettled(undefined, null, ["1"], undefined)

    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.lists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: dashboardKeys.summary() })
    expect(onSettledOption).toHaveBeenCalled()
  })
})
