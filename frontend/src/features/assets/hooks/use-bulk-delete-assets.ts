"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { bulkDeleteAssets, assetKeys } from "../api"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import {
  snapshotAssetDetails,
  snapshotAssetLists,
  rollbackAssetDetails,
  rollbackAssetLists,
  invalidateAssetLists,
  optimisticallyRemoveAssetsFromCache,
  type AssetListsCacheSnapshot,
} from "./asset-cache-utils"

export interface BulkDeleteProgress {
  current: number
  total: number
  percentage: number
}

export interface BulkDeleteAssetResult {
  successfulIds: string[]
  failedIds: string[]
  total: number
  deletedCount?: number
}

export type BulkDeleteAssetMutationContext = AssetListsCacheSnapshot

export interface UseBulkDeleteAssetsOptions {
  onSuccess?: (result: BulkDeleteAssetResult) => void
  onError?: (error: Error) => void
  onSettled?: (result?: BulkDeleteAssetResult, error?: Error | null) => void
}

const INITIAL_PROGRESS: BulkDeleteProgress = {
  current: 0,
  total: 0,
  percentage: 0,
}

/**
 * Custom hook untuk mengarsipkan banyak aset secara atomik melalui
 * POST /api/assets/bulk-delete disertai snapshot/rollback detail & list cache.
 */
export function useBulkDeleteAssets(options?: UseBulkDeleteAssetsOptions) {
  const queryClient = useQueryClient()
  const tBulk = useTranslations("assets.bulk")
  const tForm = useTranslations("assets.form")

  const [progress, setProgress] = React.useState<BulkDeleteProgress>(INITIAL_PROGRESS)

  const resetProgress = React.useCallback(() => {
    setProgress(INITIAL_PROGRESS)
  }, [])

  const mutation = useMutation<
    BulkDeleteAssetResult,
    Error,
    string[],
    BulkDeleteAssetMutationContext
  >({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) {
        return { successfulIds: [], failedIds: [], total: 0, deletedCount: 0 }
      }

      setProgress({
        current: 0,
        total: ids.length,
        percentage: 0,
      })

      const response = await bulkDeleteAssets(ids)

      setProgress({
        current: ids.length,
        total: ids.length,
        percentage: 100,
      })

      return {
        successfulIds: ids,
        failedIds: [],
        total: ids.length,
        deletedCount: response.deletedCount,
      }
    },
    onMutate: async (ids: string[]) => {
      // 1. Cancel query list dan detail agar tidak menimpa optimistic state
      await Promise.all([
        queryClient.cancelQueries({ queryKey: assetKeys.lists() }),
        ...ids.map((id) => queryClient.cancelQueries({ queryKey: assetKeys.detail(id) })),
      ])

      // 2. Snapshot cache lists & detail untuk rollback jika mutasi gagal
      const snapshots: BulkDeleteAssetMutationContext = {
        ...snapshotAssetLists(queryClient),
        previousDetails: snapshotAssetDetails(queryClient, ids),
      }

      // 3. Optimistic remove dari list
      optimisticallyRemoveAssetsFromCache(queryClient, ids)

      // 4. Bersihkan detail cache untuk IDs yang diarsipkan
      for (const id of ids) {
        queryClient.removeQueries({ queryKey: assetKeys.detail(id) })
      }

      return snapshots
    },
    onError: (error, ids, context) => {
      rollbackAssetLists(queryClient, context)
      rollbackAssetDetails(queryClient, context?.previousDetails, ids)
      resetProgress()

      toast.error(tBulk("errorTitle"), {
        description: error instanceof Error ? error.message : tForm("bulkErrorFallback"),
      })

      options?.onError?.(error)
    },
    onSuccess: (result, _ids, context) => {
      if (result.failedIds.length > 0) {
        rollbackAssetLists(queryClient, context)
        if (result.successfulIds.length > 0) {
          optimisticallyRemoveAssetsFromCache(queryClient, result.successfulIds)
        }
        rollbackAssetDetails(queryClient, context?.previousDetails, result.failedIds)

        toast.warning(tBulk("partialTitle"), {
          description: tForm("bulkPartialDesc", {
            success: result.successfulIds.length,
            failed: result.failedIds.length,
          }),
        })
      } else {
        const count = result.deletedCount ?? result.successfulIds.length
        toast.success(tBulk("successTitle"), {
          description: tForm("bulkSuccessDesc", { count }),
        })
      }

      options?.onSuccess?.(result)
    },
    onSettled: async (result, error) => {
      await Promise.all([
        invalidateAssetLists(queryClient),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.summary() }),
      ])
      options?.onSettled?.(result, error)
    },
  })

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
    data: mutation.data,
    progress,
    resetProgress,
    reset: () => {
      mutation.reset()
      resetProgress()
    },
  }
}
