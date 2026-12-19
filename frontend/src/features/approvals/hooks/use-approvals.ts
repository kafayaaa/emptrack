"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { approvalKeys, getApprovals } from "../api"
import type { ApprovalListInputQuery, ApprovalListResponse } from "../types"

export interface UseApprovalsOptions {
  enabled?: boolean
  initialData?: ApprovalListResponse
}

export function useApprovals(params?: ApprovalListInputQuery, options?: UseApprovalsOptions) {
  return useQuery<ApprovalListResponse, Error>({
    queryKey: approvalKeys.list(params),
    queryFn: ({ signal }) => getApprovals(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    enabled: options?.enabled ?? true,
    initialData: options?.initialData,
  })
}
