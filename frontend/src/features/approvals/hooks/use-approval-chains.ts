"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  approvalKeys,
  createApprovalChain,
  deleteApprovalChain,
  getApprovalChains,
  reorderApprovalChains,
  updateApprovalChain,
} from "../api"
import type {
  ApprovalChain,
  ApprovalChainFormValues,
  ApprovalChainListInputQuery,
  PatchApprovalChainValues,
  ReorderApprovalChainsValues,
} from "../types"

export function useApprovalChains(
  params?: ApprovalChainListInputQuery,
  options?: { enabled?: boolean },
) {
  return useQuery<{ data: ApprovalChain[] }, Error>({
    queryKey: approvalKeys.chainList(params),
    queryFn: ({ signal }) => getApprovalChains(params, { signal }),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
  })
}

export function useCreateApprovalChain(options?: {
  onSuccess?: (chain: ApprovalChain) => void
  suppressErrorToast?: boolean
}) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<ApprovalChain, Error, ApprovalChainFormValues>({
    mutationFn: (values) => createApprovalChain(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("chainCreateError"), {
          description: error.message || t("chainCreateErrorFallback"),
        })
      }
    },
    onSuccess: (created) => {
      toast.success(t("chainCreateSuccess", { name: created.name }))
      options?.onSuccess?.(created)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.chains() })
    },
  })
}

export function useUpdateApprovalChain(options?: {
  onSuccess?: (chain: ApprovalChain) => void
  suppressErrorToast?: boolean
}) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<ApprovalChain, Error, { id: string; data: PatchApprovalChainValues }>({
    mutationFn: ({ id, data }) => updateApprovalChain(id, data),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("chainUpdateError"), {
          description: error.message || t("chainUpdateErrorFallback"),
        })
      }
    },
    onSuccess: (updated) => {
      toast.success(t("chainUpdateSuccess", { name: updated.name }))
      options?.onSuccess?.(updated)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.chains() })
    },
  })
}

export function useDeleteApprovalChain(options?: {
  onSuccess?: () => void
  suppressErrorToast?: boolean
}) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteApprovalChain(id),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("chainDeleteError"), {
          description: error.message || t("chainDeleteErrorFallback"),
        })
      }
    },
    onSuccess: () => {
      toast.success(t("chainDeleteSuccess"))
      options?.onSuccess?.()
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.chains() })
    },
  })
}

export function useReorderApprovalChains(options?: {
  onSuccess?: (chains: ApprovalChain[]) => void
  suppressErrorToast?: boolean
}) {
  const queryClient = useQueryClient()
  const t = useTranslations("approvals.toasts")

  return useMutation<{ data: ApprovalChain[] }, Error, ReorderApprovalChainsValues>({
    mutationFn: (values) => reorderApprovalChains(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("chainReorderError"), {
          description: error.message || t("chainReorderErrorFallback"),
        })
      }
    },
    onSuccess: (result) => {
      toast.success(t("chainReorderSuccess"))
      options?.onSuccess?.(result.data)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.chains() })
    },
  })
}
