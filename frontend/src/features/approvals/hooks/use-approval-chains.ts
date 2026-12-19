"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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

  return useMutation<ApprovalChain, Error, ApprovalChainFormValues>({
    mutationFn: (values) => createApprovalChain(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal menambah langkah approval", {
          description: error.message || "Terjadi kesalahan saat menyimpan langkah.",
        })
      }
    },
    onSuccess: (created) => {
      toast.success(`Langkah "${created.name}" berhasil ditambahkan`)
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

  return useMutation<ApprovalChain, Error, { id: string; data: PatchApprovalChainValues }>({
    mutationFn: ({ id, data }) => updateApprovalChain(id, data),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal memperbarui langkah approval", {
          description: error.message || "Terjadi kesalahan saat memperbarui langkah.",
        })
      }
    },
    onSuccess: (updated) => {
      toast.success(`Langkah "${updated.name}" berhasil diperbarui`)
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

  return useMutation<void, Error, string>({
    mutationFn: (id) => deleteApprovalChain(id),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal menghapus langkah approval", {
          description: error.message || "Terjadi kesalahan saat menghapus langkah.",
        })
      }
    },
    onSuccess: () => {
      toast.success("Langkah approval berhasil dihapus")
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

  return useMutation<{ data: ApprovalChain[] }, Error, ReorderApprovalChainsValues>({
    mutationFn: (values) => reorderApprovalChains(values),
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal mengubah urutan langkah", {
          description: error.message || "Terjadi kesalahan saat menyusun ulang langkah.",
        })
      }
    },
    onSuccess: (result) => {
      toast.success("Urutan langkah approval berhasil diperbarui")
      options?.onSuccess?.(result.data)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: approvalKeys.chains() })
    },
  })
}
