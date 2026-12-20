import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { ApprovalDetailContainer } from "@/features/approvals"
import { getApprovalByIdServer } from "@/features/approvals/api/approvals.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface ApprovalDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: ApprovalDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals.meta" })

  return {
    title: t("detailTitle", { id }),
    description: t("detailDescription", { id }),
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function ApprovalDetailPage({ params }: ApprovalDetailPageProps) {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals" })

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
          title={t("detailAccessDeniedTitle")}
          description={t("detailAccessDeniedDesc")}
          backHref="/approvals"
          backLabel={t("detail.back")}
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
