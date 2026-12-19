"use client"

import { useQuery } from "@tanstack/react-query"
import { approvalKeys, getApprovalCounts } from "../api"
import type { ApprovalCounts } from "../types"

export interface UseApprovalCountsOptions {
  enabled?: boolean
}

export function useApprovalCounts(options?: UseApprovalCountsOptions) {
  return useQuery<ApprovalCounts, Error>({
    queryKey: approvalKeys.counts(),
    queryFn: ({ signal }) => getApprovalCounts({ signal }),
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  })
}
