import * as React from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { ApprovalDetailContainer } from "@/features/approvals"
import { getApprovalByIdServer } from "@/features/approvals/api/approvals.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface ApprovalDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: ApprovalDetailPageProps): Promise<Metadata> {
  const { id } = await params
  return {
    title: `Approval #${id}`,
    description: `Detail pengajuan approval #${id}, snapshot payload, dan timeline persetujuan.`,
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function ApprovalDetailPage({ params }: ApprovalDetailPageProps) {
  const { id } = await params
  let approval
  try {
    approval = await getApprovalByIdServer(id)
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(
        buildLoginUrl({
          reason: error.reason,
          redirect: `/approvals/${encodeURIComponent(id)}`,
        }),
      )
    }
    if (error instanceof ServerUpstreamError && error.status === 403) {
      return (
        <AccessDeniedCard
          data-testid="approval-detail-forbidden"
          title="Akses Detail Approval Ditolak"
          description="Anda tidak memiliki izin untuk melihat pengajuan approval ini."
          backHref="/approvals"
          backLabel="Kembali ke Approvals"
        />
      )
    }
    throw error
  }

  if (!approval) {
    notFound()
  }

  return <ApprovalDetailContainer id={id} initialData={approval} />
}
