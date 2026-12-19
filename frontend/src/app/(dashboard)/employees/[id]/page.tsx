import * as React from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { EmployeeDetailContainer } from "@/features/employees"
import { getEmployeeByIdServer } from "@/features/employees/api/employees.server"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"

interface EmployeeDetailPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EmployeeDetailPageProps): Promise<Metadata> {
  const { id } = await params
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
        title: "Akses Ditolak",
        description: "Anda tidak memiliki izin untuk melihat data karyawan ini.",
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
      title: "Employee Not Found",
      description: `Employee record with ID "${id}" could not be found.`,
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = `${employee.fullName} - ${employee.position}`
  const description = `View complete employment details for ${employee.fullName} (${employee.employeeNumber}), ${employee.position} in the ${employee.department} department at EmpTrack.`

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
          title="Akses Data Karyawan Ditolak"
          description="Anda hanya memiliki izin untuk melihat profil data karyawan Anda sendiri."
          backHref={selfHref}
          backLabel={currentUser?.employeeId ? "Lihat Data Saya" : "Kembali ke Dashboard"}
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
