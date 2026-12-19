import * as React from "react"
import { Metadata } from "next"
import Link from "next/link"
import dynamic from "next/dynamic"
import { redirect } from "next/navigation"
import { Gauge } from "lucide-react"
import { EmployeeViewContainer, EmployeeTableSkeleton } from "@/features/employees"
import { Can, PERMISSIONS, hasPermission, isEmployeeSelfScoped } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { Button } from "@/components/ui/button"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

const EmployeeCreateDialog = dynamic(() =>
  import("@/features/employees/components/employee-create-dialog").then(
    (m) => m.EmployeeCreateDialog,
  ),
)

export const metadata: Metadata = {
  title: "Employees",
  description:
    "Daftar dan kelola data seluruh karyawan, divisi, dan hierarki organisasi di EmpTrack.",
  alternates: {
    canonical: "/employees",
  },
}

export default async function EmployeePage() {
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
    return (
      <AccessDeniedCard
        title="Akses Direktori Karyawan Ditolak"
        description="Peran akun Anda tidak memiliki izin untuk melihat data karyawan."
      />
    )
  }

  if (isEmployeeSelfScoped(user)) {
    if (user.employeeId) {
      redirect(`/employees/${encodeURIComponent(user.employeeId)}`)
    }

    return (
      <AccessDeniedCard
        data-testid="employee-unlinked-profile"
        title="Profil Karyawan Belum Terhubung"
        description="Akun Anda belum terhubung dengan catatan data karyawan. Silakan hubungi tim HR untuk mengaitkan profil Anda."
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Employees</h1>
          <p className="text-sm text-muted-foreground">
            Manage and monitor all organization members and their employment details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can permission={PERMISSIONS.employeesCreate}>
            <EmployeeCreateDialog />
          </Can>
          {process.env.NODE_ENV !== "production" && (
            <Link href="/employees/benchmark">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Gauge className="size-3.5" /> Virtualization Benchmark (10k)
              </Button>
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
