"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { approvalKeys, reassignApprovalStep } from "../api"
import type { ApprovalRequest, ReassignApprovalValues } from "../types"

export interface UseReassignApprovalOptions {
  onSuccess?: (data: ApprovalRequest) => void
  onError?: (error: Error) => void
  suppressErrorToast?: boolean
}

export function useReassignApproval(id: string, options?: UseReassignApprovalOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<ApprovalRequest, Error, ReassignApprovalValues>({
    mutationFn: (values) => reassignApprovalStep(id, values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("reassignError"), {
          description: error.message || t("reassignErrorFallback"),
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(approvalKeys.detail(id), updated)
      toast.success(t("reassignSuccess", { id: updated.id }))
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
