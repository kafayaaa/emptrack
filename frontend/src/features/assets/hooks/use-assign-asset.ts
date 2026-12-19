"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { assignAsset, assetKeys } from "../api"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { AssignAssetValues } from "../schema/asset-form.schema"
import type { Asset } from "../types"

export interface UseAssignAssetOptions {
  onSuccess?: (data: Asset) => void
  onError?: (error: Error) => void
  onSettled?: (data: Asset | undefined, error: Error | null) => void
  suppressErrorToast?: boolean
}

/**
 * Custom hook untuk menugaskan aset ke karyawan aktif via POST /api/assets/[id]/assign (EMPTRACK-194).
 * Menginvalidasi cache detail, lists, history aset, dan dashboard summary setelah mutasi.
 */
export function useAssignAsset(id: string, options?: UseAssignAssetOptions) {
  const queryClient = useQueryClient()

  return useMutation<Asset, Error, AssignAssetValues>({
    mutationFn: (values: AssignAssetValues) => assignAsset(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal menugaskan aset", {
          description: error.message || "Terjadi kesalahan sistem saat menugaskan aset.",
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updatedAsset) => {
      queryClient.setQueryData(assetKeys.detail(id), updatedAsset)
      const recipientName = updatedAsset.assignedTo?.fullName
      toast.success(
        recipientName
          ? `Aset "${updatedAsset.name}" berhasil ditugaskan kepada ${recipientName}`
          : `Aset "${updatedAsset.name}" berhasil ditugaskan`,
      )
      options?.onSuccess?.(updatedAsset)
    },
    onSettled: (data, error) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: assetKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: assetKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: assetKeys.history(id) }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.summary() }),
      ])
      options?.onSettled?.(data, error)
    },
  })
}
