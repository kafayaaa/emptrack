"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { approvalKeys, submitApprovalRequest } from "../api"
import { APPROVAL_REQUEST_TYPE_LABELS } from "../schema/approval.schema"
import type { ApprovalRequest, SubmitApprovalRequestValues } from "../types"

export interface UseSubmitApprovalOptions {
  onSuccess?: (data: ApprovalRequest) => void
  onError?: (error: Error) => void
  suppressErrorToast?: boolean
}

export function useSubmitApproval(options?: UseSubmitApprovalOptions) {
  const queryClient = useQueryClient()

  return useMutation<ApprovalRequest, Error, SubmitApprovalRequestValues>({
    mutationFn: (values) => submitApprovalRequest(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal mengajukan approval", {
          description: error.message || "Terjadi kesalahan saat mengirim pengajuan.",
        })
      }
      options?.onError?.(error)
    },
    onSuccess: (created) => {
      queryClient.setQueryData(approvalKeys.detail(created.id), created)
      toast.success(
        `Pengajuan ${APPROVAL_REQUEST_TYPE_LABELS[created.requestType]} #${created.id} berhasil dikirim`,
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
