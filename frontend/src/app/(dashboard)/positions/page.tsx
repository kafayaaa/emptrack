import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { PositionsManager } from "@/features/master-data"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Positions",
  description: "Manajemen data master posisi dan jabatan organisasi EmpTrack.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function PositionsPage() {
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
        title="Akses Posisi Ditolak"
        description="Halaman manajemen posisi hanya dapat diakses oleh role dengan izin positions.view."
        backHref="/dashboard"
        backLabel="Kembali ke Dashboard"
      />
    )
  }

  return <PositionsManager />
}
