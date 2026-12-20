import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { DepartmentsManager } from "@/features/master-data"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Departments",
  description: "Manajemen data master departemen organisasi EmpTrack.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function DepartmentsPage() {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/departments" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.departmentsView)) {
    return (
      <AccessDeniedCard
        data-testid="departments-forbidden"
        title="Akses Departemen Ditolak"
        description="Halaman manajemen departemen hanya dapat diakses oleh role dengan izin departments.view."
        backHref="/dashboard"
        backLabel="Kembali ke Dashboard"
      />
    )
  }

  return <DepartmentsManager />
}
