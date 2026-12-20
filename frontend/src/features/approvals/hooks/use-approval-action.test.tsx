import { describe, it, expect, vi, beforeEach } from "vitest"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import { approvalKeys } from "../api/approval-keys"
import * as apiModule from "../api/approvals.api"
import type { ApprovalRequest } from "../types"
import { useApprovalAction } from "./use-approval-action"
import { useSubmitApproval } from "./use-submit-approval"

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

describe("approval workflow hooks: submit -> approve/reject -> side effect", () => {
  const mockInvalidateQueries = vi.fn().mockResolvedValue(undefined)
  const mockSetQueryData = vi.fn()

  const approvedAssetRequest: ApprovalRequest = {
    id: "55",
    requesterEmployeeId: "42",
    requestType: "asset_assignment",
    targetId: "101",
    status: "approved",
    currentStepOrder: 2,
    canAct: false,
    canCancel: false,
    canReassign: false,
    steps: [],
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

  it("useSubmitApproval menginvalidasi lists dan counts setelah submit", () => {
    useSubmitApproval()
    const options = vi.mocked(useMutation).mock.calls[0]?.[0]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSuccess({ ...approvedAssetRequest, status: "pending" })
    expect(mockSetQueryData).toHaveBeenCalledWith(
      approvalKeys.detail("55"),
      expect.objectContaining({ status: "pending" }),
    )
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSettled()
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.lists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.counts() })
  })

  it("useApprovalAction saat final approve aset memanggil invalidasi assetKeys & dashboardKeys (side effect)", async () => {
    const spy = vi.spyOn(apiModule, "processApprovalAction").mockResolvedValue(approvedAssetRequest)
    useApprovalAction("55")
    const options = vi.mocked(useMutation).mock.calls[0]?.[0]

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (options as any).mutationFn({ action: "approve", comments: "OK" })
    expect(spy).toHaveBeenCalledWith("55", { action: "approve", comments: "OK" })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSuccess(approvedAssetRequest, { action: "approve", comments: "OK" })
    expect(toast.success).toHaveBeenCalledWith(
      "Pengajuan #55 disetujui penuh — status aset telah diperbarui otomatis",
    )

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSettled(approvedAssetRequest, null, { action: "approve", comments: "OK" })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.detail("55") })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.lists() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.counts() })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: assetKeys.all })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: dashboardKeys.summary() })
  })

  it("useApprovalAction saat reject TIDAK menginvalidasi assetKeys atau dashboardKeys", () => {
    const rejected: ApprovalRequest = { ...approvedAssetRequest, status: "rejected" }
    useApprovalAction("55")
    const options = vi.mocked(useMutation).mock.calls[0]?.[0]

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSuccess(rejected, { action: "reject", comments: "Tidak sesuai" })
    expect(toast.success).toHaveBeenCalledWith("Pengajuan #55 berhasil ditolak")

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(options as any).onSettled(rejected, null, { action: "reject", comments: "Tidak sesuai" })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: approvalKeys.lists() })
    expect(mockInvalidateQueries).not.toHaveBeenCalledWith({ queryKey: assetKeys.all })
    expect(mockInvalidateQueries).not.toHaveBeenCalledWith({ queryKey: dashboardKeys.summary() })
  })
})
