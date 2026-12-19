import * as React from "react"
import { Metadata } from "next"
import dynamic from "next/dynamic"
import { redirect } from "next/navigation"
import { AssetViewContainer } from "@/features/assets"
import { DataTableSkeleton } from "@/components/shared/data-table"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { Can, PERMISSIONS, hasPermission, isEmployeeSelfScoped } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

const AssetCreateDialog = dynamic(() =>
  import("@/features/assets/components/asset-create-dialog").then((m) => m.AssetCreateDialog),
)

export const metadata: Metadata = {
  title: "Assets",
  description:
    "Daftar dan monitoring aset inventaris perusahaan, spesifikasi, dan status pemakaian di EmpTrack.",
  alternates: {
    canonical: "/assets",
  },
}

export default async function AssetsPage() {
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
    return (
      <AccessDeniedCard
        title="Akses Daftar Aset Ditolak"
        description="Peran akun Anda tidak memiliki izin untuk melihat data aset inventaris."
      />
    )
  }

  const selfScoped = isEmployeeSelfScoped(user)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {selfScoped ? "Aset Saya" : "Assets"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {selfScoped
              ? "Daftar perangkat dan inventaris perusahaan yang saat ini ditugaskan kepada Anda."
              : "Track and manage company hardware, equipment, and assets."}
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
