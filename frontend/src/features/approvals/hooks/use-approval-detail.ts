"use client"

import { useQuery } from "@tanstack/react-query"
import { approvalKeys, getApprovalById } from "../api"
import type { ApprovalRequest } from "../types"

export interface UseApprovalDetailOptions {
  initialData?: ApprovalRequest
  enabled?: boolean
}

export function useApprovalDetail(id: string, options?: UseApprovalDetailOptions) {
  return useQuery<ApprovalRequest, Error>({
    queryKey: approvalKeys.detail(id),
    queryFn: ({ signal }) => getApprovalById(id, { signal }),
    initialData: options?.initialData,
    enabled: (options?.enabled ?? true) && Boolean(id),
    staleTime: 15_000,
  })
}
