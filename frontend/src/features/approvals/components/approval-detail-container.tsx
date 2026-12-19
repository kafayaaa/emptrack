"use client"

import * as React from "react"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useApprovalDetail } from "../hooks"
import type { ApprovalRequest } from "../types"
import { ApprovalDetailView } from "./approval-detail-view"

export interface ApprovalDetailContainerProps {
  id: string
  initialData: ApprovalRequest
}

export function ApprovalDetailContainer({ id, initialData }: ApprovalDetailContainerProps) {
  const { data, isError, error, refetch } = useApprovalDetail(id, { initialData })

  if (isError && !data) {
    return (
      <div
        role="alert"
        className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-xl border border-destructive/20 bg-card p-8 text-center"
      >
        <p className="text-sm font-medium text-destructive">
          {error?.message || "Gagal memuat detail pengajuan approval."}
        </p>
        <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5">
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>Coba Lagi</span>
        </Button>
      </div>
    )
  }

  return <ApprovalDetailView approval={data ?? initialData} />
}
