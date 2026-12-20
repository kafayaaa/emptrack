import * as React from "react"
import { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { DashboardView } from "@/features/dashboard/components/dashboard-view"
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton"
import { getDashboardSummaryServer } from "@/features/dashboard/api/dashboard.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "dashboard.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/dashboard",
    },
  }
}

export default async function DashboardPage() {
  let initialData
  try {
    initialData = await getDashboardSummaryServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/dashboard" }))
    }
    throw error
  }

  return (
    <React.Suspense fallback={<DashboardSkeleton />}>
      <DashboardView initialData={initialData} />
    </React.Suspense>
  )
}
