import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { Skeleton } from "@/components/ui/skeleton"
import { ApprovalsInbox } from "@/features/approvals"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/approvals",
    },
  }
}

export default async function ApprovalsPage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "approvals" })

  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/approvals" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.approvalsView)) {
    return <AccessDeniedCard title={t("accessDeniedTitle")} description={t("accessDeniedDesc")} />
  }

  return (
    <React.Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-full max-w-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <ApprovalsInbox />
    </React.Suspense>
  )
}
