import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { ApprovalChainsManager } from "@/features/approvals"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals.meta" })

  return {
    title: t("chainsTitle"),
    description: t("chainsDescription"),
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function ApprovalChainsPage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals" })

  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/approvals/chains" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.approvalsManage)) {
    return (
      <AccessDeniedCard
        data-testid="approval-chains-forbidden"
        title={t("chainsAccessDeniedTitle")}
        description={t("chainsAccessDeniedDesc")}
        backHref="/approvals"
        backLabel={t("detail.back")}
      />
    )
  }

  return <ApprovalChainsManager />
}
