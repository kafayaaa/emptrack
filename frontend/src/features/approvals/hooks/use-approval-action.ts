"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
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
  const t = useTranslations("approvals.toasts")

  return useMutation<ApprovalRequest, Error, ApprovalActionValues>({
    mutationFn: (values) => processApprovalAction(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("actionError"), {
          description: error.message || t("actionErrorFallback"),
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(approvalKeys.detail(id), updated)

      if (variables.action === "reject") {
        toast.success(t("rejectedSuccess", { id: updated.id }))
      } else if (updated.status === "approved") {
        const hasAssetSideEffect =
          updated.requestType === "asset_assignment" || updated.requestType === "asset_return"
        toast.success(
          hasAssetSideEffect
            ? t("approvedFinalAsset", { id: updated.id })
            : t("approvedFinal", { id: updated.id }),
        )
      } else {
        toast.success(t("approvedNext", { id: updated.id, step: updated.currentStepOrder }))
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
