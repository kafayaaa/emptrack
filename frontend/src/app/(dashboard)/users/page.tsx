import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { UsersManager } from "@/features/users"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Users",
  description: "Manajemen akun pengguna, role RBAC, dan tautan karyawan EmpTrack.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function UsersPage() {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/users" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.usersView)) {
    return (
      <AccessDeniedCard
        data-testid="users-forbidden"
        title="Akses Manajemen Pengguna Ditolak"
        description="Halaman manajemen pengguna hanya dapat diakses oleh Super Admin dengan izin users.view."
        backHref="/dashboard"
        backLabel="Kembali ke Dashboard"
      />
    )
  }

  return <UsersManager />
}
