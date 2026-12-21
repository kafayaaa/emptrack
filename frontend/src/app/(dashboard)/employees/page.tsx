import * as React from "react"
import { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import Link from "next/link"
import dynamic from "next/dynamic"
import { redirect } from "next/navigation"
import { Gauge } from "lucide-react"
import { EmployeeViewContainer, EmployeeTableSkeleton } from "@/features/employees"
import { Can, PERMISSIONS, hasPermission, isEmployeeSelfScoped } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

const EmployeeCreateDialog = dynamic(() =>
  import("@/features/employees/components/employee-create-dialog").then(
    (m) => m.EmployeeCreateDialog,
  ),
)

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "employees.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/employees",
    },
  }
}

export default async function EmployeePage() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "employees" })

  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/employees" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.employeesView)) {
    return <AccessDeniedCard title={t("accessDeniedTitle")} description={t("accessDeniedDesc")} />
  }

  if (isEmployeeSelfScoped(user)) {
    if (user.employeeId) {
      redirect(`/employees/${encodeURIComponent(user.employeeId)}`)
    }

    return (
      <AccessDeniedCard
        data-testid="employee-unlinked-profile"
        title={t("unlinkedTitle")}
        description={t("unlinkedDesc")}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission={PERMISSIONS.employeesCreate}>
            <EmployeeCreateDialog />
          </Can>
          {process.env.NODE_ENV !== "production" && (
            <Link
              href="/employees/benchmark"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5 text-xs")}
            >
              <Gauge className="size-3.5" aria-hidden="true" /> {t("benchmarkLabel")}
            </Link>
          )}
        </div>
      </div>

      <React.Suspense fallback={<EmployeeTableSkeleton rowCount={10} />}>
        <EmployeeViewContainer />
      </React.Suspense>
    </div>
  )
}
