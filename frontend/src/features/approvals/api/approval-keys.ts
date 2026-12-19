import { createQueryKeyFactory } from "@/lib/query-keys"
import type { ApprovalChainListInputQuery, ApprovalListInputQuery } from "../schema/approval.schema"

type InfiniteApprovalParams = Omit<ApprovalListInputQuery, "page">

/**
 * Standardized Query Key Factory for Approvals domain (EMPTRACK-196).
 */
export const approvalKeys = createQueryKeyFactory<
  "approvals",
  ApprovalListInputQuery,
  InfiniteApprovalParams,
  string,
  {
    counts: () => readonly ["approvals", "counts"]
    chains: () => readonly ["approvals", "chains"]
    chainList: (
      params?: ApprovalChainListInputQuery,
    ) => readonly ["approvals", "chains", ApprovalChainListInputQuery | undefined]
  }
>("approvals", {
  counts: () => ["approvals", "counts"] as const,
  chains: () => ["approvals", "chains"] as const,
  chainList: (params?: ApprovalChainListInputQuery) => ["approvals", "chains", params] as const,
})
