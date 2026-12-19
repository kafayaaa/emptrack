"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import { approvalKeys, processApprovalAction } from "../api"
import type { ApprovalActionValues, ApprovalRequest } from "../types"

export interface UseApprovalActionOptions {
  onSuccess?: (data: ApprovalRequest) => void
  onError?: (error: Error) => void
  suppressErrorToast?: boolean
}

export function useApprovalAction(id: string, options?: UseApprovalActionOptions) {
  const queryClient = useQueryClient()

  return useMutation<ApprovalRequest, Error, ApprovalActionValues>({
    mutationFn: (values) => processApprovalAction(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal memproses approval", {
          description: error.message || "Terjadi kesalahan saat memproses langkah approval.",
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(approvalKeys.detail(id), updated)

      if (variables.action === "reject") {
        toast.success(`Pengajuan #${updated.id} berhasil ditolak`)
      } else if (updated.status === "approved") {
        const hasAssetSideEffect =
          updated.requestType === "asset_assignment" || updated.requestType === "asset_return"
        toast.success(
          hasAssetSideEffect
            ? `Pengajuan #${updated.id} disetujui penuh — status aset telah diperbarui otomatis`
            : `Pengajuan #${updated.id} telah disetujui sepenuhnya`,
        )
      } else {
        toast.success(
          `Langkah disetujui — pengajuan #${updated.id} dilanjutkan ke langkah #${updated.currentStepOrder}`,
        )
      }

      options?.onSuccess?.(updated)
    },
    onSettled: (updated) => {
      const invalidations: Promise<unknown>[] = [
        queryClient.invalidateQueries({ queryKey: approvalKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: approvalKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: approvalKeys.counts() }),
      ]

      if (
        updated?.status === "approved" &&
        (updated.requestType === "asset_assignment" || updated.requestType === "asset_return")
      ) {
        invalidations.push(queryClient.invalidateQueries({ queryKey: assetKeys.all }))
        invalidations.push(queryClient.invalidateQueries({ queryKey: dashboardKeys.summary() }))
      }

      void Promise.all(invalidations)
    },
  })
}
