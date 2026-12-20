"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { bulkDeleteEmployees, employeeKeys } from "../api/employees.api"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import {
  snapshotEmployeeDetails,
  snapshotEmployeeLists,
  rollbackEmployeeDetails,
  rollbackEmployeeLists,
  invalidateEmployeeLists,
  optimisticallyRemoveEmployeesFromCache,
  type EmployeeListsCacheSnapshot,
} from "./employee-cache-utils"

export interface BulkDeleteProgress {
  current: number
  total: number
  percentage: number
}

export interface BulkDeleteResult {
  successfulIds: string[]
  failedIds: string[]
  total: number
  deletedCount?: number
}

export type BulkDeleteMutationContext = EmployeeListsCacheSnapshot

export interface UseBulkDeleteEmployeesOptions {
  onSuccess?: (result: BulkDeleteResult) => void
  onError?: (error: Error) => void
  onSettled?: (result?: BulkDeleteResult, error?: Error | null) => void
}

const INITIAL_PROGRESS: BulkDeleteProgress = {
  current: 0,
  total: 0,
  percentage: 0,
}

/**
 * Custom hook untuk mengarsipkan banyak karyawan secara atomik melalui
 * POST /api/employees/bulk-delete disertai snapshot/rollback detail & list cache.
 */
export function useBulkDeleteEmployees(options?: UseBulkDeleteEmployeesOptions) {
  const queryClient = useQueryClient()
  const tBulk = useTranslations("employees.bulk")
  const tForm = useTranslations("employees.form")

  const [progress, setProgress] = React.useState<BulkDeleteProgress>(INITIAL_PROGRESS)

  const resetProgress = React.useCallback(() => {
    setProgress(INITIAL_PROGRESS)
  }, [])

  const mutation = useMutation<BulkDeleteResult, Error, string[], BulkDeleteMutationContext>({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) {
        return { successfulIds: [], failedIds: [], total: 0, deletedCount: 0 }
      }

      setProgress({
        current: 0,
        total: ids.length,
        percentage: 0,
      })

      const response = await bulkDeleteEmployees(ids)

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
        queryClient.cancelQueries({ queryKey: employeeKeys.lists() }),
        queryClient.cancelQueries({ queryKey: employeeKeys.infiniteLists() }),
        ...ids.map((id) => queryClient.cancelQueries({ queryKey: employeeKeys.detail(id) })),
      ])

      // 2. Snapshot cache lists & detail untuk rollback jika mutasi gagal
      const snapshots: BulkDeleteMutationContext = {
        ...snapshotEmployeeLists(queryClient),
        previousDetails: snapshotEmployeeDetails(queryClient, ids),
      }

      // 3. Optimistic remove dari paginated & infinite lists
      optimisticallyRemoveEmployeesFromCache(queryClient, ids)

      // 4. Bersihkan detail cache untuk IDs yang diarsipkan
      for (const id of ids) {
        queryClient.removeQueries({ queryKey: employeeKeys.detail(id) })
      }

      return snapshots
    },
    onError: (error, ids, context) => {
      // Transaksi atomik gagal: pulihkan lists & hanya detail untuk ID yang gagal
      rollbackEmployeeLists(queryClient, context)
      rollbackEmployeeDetails(queryClient, context?.previousDetails, ids)
      resetProgress()

      toast.error(tBulk("errorTitle"), {
        description: error instanceof Error ? error.message : tForm("bulkErrorFallback"),
      })

      options?.onError?.(error)
    },
    onSuccess: (result, _ids, context) => {
      if (result.failedIds.length > 0) {
        // Jika ada respons partial failure, pulihkan hanya ID yang gagal
        rollbackEmployeeLists(queryClient, context)
        if (result.successfulIds.length > 0) {
          optimisticallyRemoveEmployeesFromCache(queryClient, result.successfulIds)
        }
        rollbackEmployeeDetails(queryClient, context?.previousDetails, result.failedIds)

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
        invalidateEmployeeLists(queryClient),
        queryClient.invalidateQueries({ queryKey: assetKeys.all }),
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
