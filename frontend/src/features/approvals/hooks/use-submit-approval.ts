"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { approvalKeys, submitApprovalRequest } from "../api"
import type { ApprovalRequest, SubmitApprovalRequestValues } from "../types"

export interface UseSubmitApprovalOptions {
  onSuccess?: (data: ApprovalRequest) => void
  onError?: (error: Error) => void
  suppressErrorToast?: boolean
}

export function useSubmitApproval(options?: UseSubmitApprovalOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")
  const tTypes = useTranslations("approvals.types")

  return useMutation<ApprovalRequest, Error, SubmitApprovalRequestValues>({
    mutationFn: (values) => submitApprovalRequest(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("submitError"), {
          description: error.message || t("submitErrorFallback"),
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (created) => {
      queryClient.setQueryData(approvalKeys.detail(created.id), created)
      toast.success(
        t("submitSuccess", {
          type: tTypes(created.requestType),
          id: created.id,
        }),
      )
      options?.onSuccess?.(created)
    },
    onSettled: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: approvalKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: approvalKeys.counts() }),
      ])
    },
  })
}
