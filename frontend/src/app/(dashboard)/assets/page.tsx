import * as React from "react"
import { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import dynamic from "next/dynamic"
import { redirect } from "next/navigation"
import { AssetViewContainer } from "@/features/assets"
import { DataTableSkeleton } from "@/components/shared/data-table"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { Can, PERMISSIONS, hasPermission, isEmployeeSelfScoped } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

const AssetCreateDialog = dynamic(() =>
  import("@/features/assets/components/asset-create-dialog").then((m) => m.AssetCreateDialog),
)

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "assets.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/assets",
    },
  }
}

export default async function AssetsPage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "assets" })

  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/assets" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.assetsView)) {
    return <AccessDeniedCard title={t("accessDeniedTitle")} description={t("accessDeniedDesc")} />
  }

  const selfScoped = isEmployeeSelfScoped(user)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {selfScoped ? t("myTitle") : t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {selfScoped ? t("mySubtitle") : t("subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission={PERMISSIONS.assetsCreate}>
            <AssetCreateDialog />
          </Can>
        </div>
      </div>

      <React.Suspense fallback={<DataTableSkeleton rowCount={10} columnCount={8} />}>
        <AssetViewContainer />
      </React.Suspense>
    </div>
  )
}
