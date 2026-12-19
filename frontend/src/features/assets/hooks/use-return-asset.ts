"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { returnAsset, assetKeys } from "../api"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { ReturnAssetValues } from "../schema/asset-form.schema"
import type { Asset } from "../types"

export interface UseReturnAssetOptions {
  onSuccess?: (data: Asset) => void
  onError?: (error: Error) => void
  onSettled?: (data: Asset | undefined, error: Error | null) => void
  suppressErrorToast?: boolean
}

/**
 * Custom hook untuk mengembalikan aset ke inventaris tersedia via POST /api/assets/[id]/return (EMPTRACK-194).
 * Menginvalidasi cache detail, lists, history aset, dan dashboard summary setelah mutasi.
 */
export function useReturnAsset(id: string, options?: UseReturnAssetOptions) {
  const queryClient = useQueryClient()

  return useMutation<Asset, Error, ReturnAssetValues | undefined>({
    mutationFn: (values?: ReturnAssetValues) => returnAsset(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal mengembalikan aset", {
          description: error.message || "Terjadi kesalahan sistem saat mengembalikan aset.",
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updatedAsset) => {
      queryClient.setQueryData(assetKeys.detail(id), updatedAsset)
      toast.success(`Aset "${updatedAsset.name}" berhasil dikembalikan ke inventaris`)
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
