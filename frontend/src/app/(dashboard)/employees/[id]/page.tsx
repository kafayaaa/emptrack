import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { notFound, redirect } from "next/navigation"
import { EmployeeDetailContainer } from "@/features/employees"
import { getEmployeeByIdServer } from "@/features/employees/api/employees.server"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface EmployeeDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EmployeeDetailPageProps): Promise<Metadata> {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "employees.detailMeta" })

  let employee
  try {
    employee = await getEmployeeByIdServer(id)
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(
        buildLoginUrl({
          reason: error.reason,
          redirect: `/employees/${encodeURIComponent(id)}`,
        }),
      )
    }
    if (error instanceof ServerUpstreamError && error.status === 403) {
      return {
        title: t("forbiddenTitle"),
        description: t("forbiddenDesc"),
        robots: {
          index: false,
          follow: false,
        },
      }
    }
    throw error
  }

  if (!employee) {
    return {
      title: t("notFoundTitle"),
      description: t("notFoundDesc", { id }),
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = `${employee.fullName} - ${employee.position}`
  const description = t("description", {
    name: employee.fullName,
    employeeNumber: employee.employeeNumber,
    position: employee.position,
    department: employee.department,
  })

  return {
    title,
    description,
    alternates: {
      canonical: `/employees/${employee.id}`,
    },
    openGraph: {
      title: `${employee.fullName} - ${employee.position} | EmpTrack`,
      description,
      url: `/employees/${employee.id}`,
      type: "profile",
      firstName: employee.fullName.split(" ")[0],
      lastName: employee.fullName.split(" ").slice(1).join(" ") || undefined,
      username: employee.employeeNumber,
    },
    twitter: {
      card: "summary",
      title: `${employee.fullName} - ${employee.position}`,
      description,
    },
  }
}

export default async function EmployeeDetailPage({ params }: EmployeeDetailPageProps) {
  const { id } = await params
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "employees" })
  const tCommon = await getTranslations({ locale, namespace: "common" })

  let employee
  try {
    employee = await getEmployeeByIdServer(id)
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(
        buildLoginUrl({
          reason: error.reason,
          redirect: `/employees/${encodeURIComponent(id)}`,
        }),
      )
    }
    if (error instanceof ServerUpstreamError && error.status === 403) {
      const currentUser = await getCurrentUserServer().catch(() => null)
      const selfHref = currentUser?.employeeId
        ? `/employees/${encodeURIComponent(currentUser.employeeId)}`
        : "/dashboard"
      return (
        <AccessDeniedCard
          data-testid="employee-detail-forbidden"
          title={t("detailAccessDeniedTitle")}
          description={t("detailAccessDeniedDesc")}
          backHref={selfHref}
          backLabel={currentUser?.employeeId ? t("viewMyData") : tCommon("backToDashboard")}
        />
      )
    }
    throw error
  }

  if (!employee) {
    notFound()
  }

  return <EmployeeDetailContainer id={id} initialData={employee} />
}
