import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { PositionsManager } from "@/features/master-data"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "masterData.positions" })

  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function PositionsPage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "masterData.positions" })
  const tCommon = await getTranslations({ locale, namespace: "common" })

  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/positions" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.positionsView)) {
    return (
      <AccessDeniedCard
        data-testid="positions-forbidden"
        title={t("accessDeniedTitle")}
        description={t("accessDeniedDesc")}
        backHref="/dashboard"
        backLabel={tCommon("backToDashboard")}
      />
    )
  }

  return <PositionsManager />
}
