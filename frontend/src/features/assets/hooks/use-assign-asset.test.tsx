import { describe, it, expect, vi, beforeEach } from "vitest"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useAssignAsset } from "./use-assign-asset"
import * as apiModule from "../api/assets.api"
import { assetKeys } from "../api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { Asset } from "../types"

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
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
    error: vi.fn(),
  },
}))

describe("useAssignAsset hook (EMPTRACK-194)", () => {
  const mockInvalidateQueries = vi.fn().mockResolvedValue(undefined)
  const mockSetQueryData = vi.fn()

  const assignedAsset: Asset = {
    id: "ast-42",
    assetTag: "AST-00042",
    name: "ThinkPad X1 Carbon",
    category: "Laptop",
    model: "Gen 12",
    serialNumber: "SN-TP-42",
    status: "assigned",
    purchaseDate: "2025-01-10",
    purchaseCost: 26000000,
    assignedToId: "120",
    assignedAt: "2026-12-19",
    assignedTo: {
      id: "120",
      employeeNumber: "EMP-00120",
      fullName: "Nadia Putri",
      department: "Engineering",
      email: "nadia@emptrack.test",
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useQueryClient).mockReturnValue({
      invalidateQueries: mockInvalidateQueries,
      setQueryData: mockSetQueryData,
    } as unknown as ReturnType<typeof useQueryClient>)
    vi.mocked(useMutation).mockReturnValue({
      mutate: vi.fn(),
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useMutation>)
  })

  it("memanggil assignAsset pada mutationFn", async () => {
    const spy = vi.spyOn(apiModule, "assignAsset").mockResolvedValue(assignedAsset)

    useAssignAsset("ast-42")
    const options = vi.mocked(useMutation).mock.calls[0][0]
    const payload = { employeeId: "120", notes: "Onboarding" }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (options as any).mutationFn(payload)
    expect(spy).toHaveBeenCalledWith("ast-42", payload)
  })

  it("memperbarui detail cache, menampilkan toast, dan menginvalidasi detail/lists/history/dashboard", () => {
    const onSuccess = vi.fn()
    const onSettled = vi.fn()

    useAssignAsset("ast-42", { onSuccess, onSettled })
    const options = vi.mocked(useMutation).mock.calls[0][0]

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSuccess(assignedAsset)
    expect(mockSetQueryData).toHaveBeenCalledWith(assetKeys.detail("ast-42"), assignedAsset)
    expect(toast.success).toHaveBeenCalledWith(
      'Aset "ThinkPad X1 Carbon" berhasil ditugaskan kepada Nadia Putri',
    )
    expect(onSuccess).toHaveBeenCalledWith(assignedAsset)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSettled(assignedAsset, null)
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.detail("ast-42") })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.lists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.history("ast-42") })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: dashboardKeys.summary() })
    expect(onSettled).toHaveBeenCalledWith(assignedAsset, null)
  })

  it("menampilkan atau menekan toast error sesuai suppressErrorToast", () => {
    const err = new Error("Already assigned")

    useAssignAsset("ast-42")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(vi.mocked(useMutation).mock.calls[0][0] as any).onError(err)
    expect(toast.error).toHaveBeenCalledWith("Gagal Menugaskan Aset", {
      description: "Already assigned",
    })

    vi.clearAllMocks()
    const onError = vi.fn()
    useAssignAsset("ast-42", { suppressErrorToast: true, onError })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(vi.mocked(useMutation).mock.calls[0][0] as any).onError(err)
    expect(toast.error).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledWith(err)
  })
})
