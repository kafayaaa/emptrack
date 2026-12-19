import { z } from "zod"
import { apiClient } from "@/lib/api-client"
import {
  approvalChainSchema,
  approvalCountsSchema,
  approvalListResponseSchema,
  approvalRequestSchema,
  type ApprovalActionValues,
  type ApprovalChain,
  type ApprovalChainFormValues,
  type ApprovalChainListInputQuery,
  type ApprovalCounts,
  type ApprovalListInputQuery,
  type ApprovalListResponse,
  type ApprovalRequest,
  type CancelApprovalValues,
  type PatchApprovalChainValues,
  type ReassignApprovalValues,
  type ReorderApprovalChainsValues,
  type SubmitApprovalRequestValues,
} from "../schema/approval.schema"

export { approvalKeys } from "./approval-keys"

export interface RequestSignalOptions {
  signal?: AbortSignal
}

const approvalChainListResponseSchema = z.object({
  data: z.array(approvalChainSchema),
})

export async function getApprovals(
  params?: ApprovalListInputQuery,
  options?: RequestSignalOptions,
): Promise<ApprovalListResponse> {
  return apiClient.get<ApprovalListResponse>("/api/approvals", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: approvalListResponseSchema,
    signal: options?.signal,
  })
}

export async function getApprovalCounts(options?: RequestSignalOptions): Promise<ApprovalCounts> {
  return apiClient.get<ApprovalCounts>("/api/approvals/counts", {
    schema: approvalCountsSchema,
    signal: options?.signal,
  })
}

export async function getApprovalById(
  id: string,
  options?: RequestSignalOptions,
): Promise<ApprovalRequest> {
  return apiClient.get<ApprovalRequest>(`/api/approvals/${encodeURIComponent(id)}`, {
    schema: approvalRequestSchema,
    signal: options?.signal,
  })
}

export async function submitApprovalRequest(
  data: SubmitApprovalRequestValues,
  options?: RequestSignalOptions,
): Promise<ApprovalRequest> {
  return apiClient.post<ApprovalRequest>("/api/approvals", data, {
    schema: approvalRequestSchema,
    signal: options?.signal,
  })
}

export async function processApprovalAction(
  id: string,
  data: ApprovalActionValues,
  options?: RequestSignalOptions,
): Promise<ApprovalRequest> {
  return apiClient.post<ApprovalRequest>(`/api/approvals/${encodeURIComponent(id)}/action`, data, {
    schema: approvalRequestSchema,
    signal: options?.signal,
  })
}

export async function cancelApprovalRequest(
  id: string,
  data?: CancelApprovalValues,
  options?: RequestSignalOptions,
): Promise<ApprovalRequest> {
  return apiClient.post<ApprovalRequest>(
    `/api/approvals/${encodeURIComponent(id)}/cancel`,
    data ?? {},
    {
      schema: approvalRequestSchema,
      signal: options?.signal,
    },
  )
}

export async function reassignApprovalStep(
  id: string,
  data: ReassignApprovalValues,
  options?: RequestSignalOptions,
): Promise<ApprovalRequest> {
  return apiClient.post<ApprovalRequest>(
    `/api/approvals/${encodeURIComponent(id)}/reassign`,
    data,
    {
      schema: approvalRequestSchema,
      signal: options?.signal,
    },
  )
}

export async function getApprovalChains(
  params?: ApprovalChainListInputQuery,
  options?: RequestSignalOptions,
): Promise<{ data: ApprovalChain[] }> {
  return apiClient.get<{ data: ApprovalChain[] }>("/api/approval-chains", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: approvalChainListResponseSchema,
    signal: options?.signal,
  })
}

export async function createApprovalChain(
  data: ApprovalChainFormValues,
  options?: RequestSignalOptions,
): Promise<ApprovalChain> {
  return apiClient.post<ApprovalChain>("/api/approval-chains", data, {
    schema: approvalChainSchema,
    signal: options?.signal,
  })
}

export async function updateApprovalChain(
  id: string,
  data: PatchApprovalChainValues,
  options?: RequestSignalOptions,
): Promise<ApprovalChain> {
  return apiClient.patch<ApprovalChain>(`/api/approval-chains/${encodeURIComponent(id)}`, data, {
    schema: approvalChainSchema,
    signal: options?.signal,
  })
}

export async function deleteApprovalChain(
  id: string,
  options?: RequestSignalOptions,
): Promise<void> {
  return apiClient.delete<void>(`/api/approval-chains/${encodeURIComponent(id)}`, {
    signal: options?.signal,
  })
}

export async function reorderApprovalChains(
  data: ReorderApprovalChainsValues,
  options?: RequestSignalOptions,
): Promise<{ data: ApprovalChain[] }> {
  return apiClient.post<{ data: ApprovalChain[] }>("/api/approval-chains/reorder", data, {
    schema: approvalChainListResponseSchema,
    signal: options?.signal,
  })
}
