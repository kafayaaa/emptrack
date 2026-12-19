import * as React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { Skeleton } from "@/components/ui/skeleton"
import { ApprovalsInbox } from "@/features/approvals"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Approvals",
  description: "Inbox persetujuan berjenjang, daftar pengajuan, dan riwayat keputusan EmpTrack.",
  alternates: {
    canonical: "/approvals",
  },
}

export default async function ApprovalsPage() {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/approvals" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.approvalsView)) {
    return (
      <AccessDeniedCard
        title="Akses Approvals Ditolak"
        description="Peran akun Anda tidak memiliki izin untuk membuka modul approvals."
      />
    )
  }

  return (
    <React.Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-full max-w-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <ApprovalsInbox />
    </React.Suspense>
  )
}
