"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { approvalKeys, cancelApprovalRequest } from "../api"
import type { ApprovalRequest, CancelApprovalValues } from "../types"

export interface UseCancelApprovalOptions {
  onSuccess?: (data: ApprovalRequest) => void
  onError?: (error: Error) => void
  suppressErrorToast?: boolean
}

export function useCancelApproval(id: string, options?: UseCancelApprovalOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<ApprovalRequest, Error, CancelApprovalValues | undefined>({
    mutationFn: (values) => cancelApprovalRequest(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("cancelError"), {
          description: error.message || t("cancelErrorFallback"),
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(approvalKeys.detail(id), updated)
      toast.success(t("cancelSuccess", { id: updated.id }))
      options?.onSuccess?.(updated)
    },
    onSettled: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: approvalKeys.detail(id) }),
        queryClient.invalidateQueries({ queryKey: approvalKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: approvalKeys.counts() }),
      ])
    },
  })
}
