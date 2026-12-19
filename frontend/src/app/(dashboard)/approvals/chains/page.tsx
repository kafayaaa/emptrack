import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { ApprovalChainsManager } from "@/features/approvals"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Approval Chains",
  description: "Konfigurasi urutan dan otorisasi langkah rantai approval per tipe pengajuan.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function ApprovalChainsPage() {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/approvals/chains" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.approvalsManage)) {
    return (
      <AccessDeniedCard
        data-testid="approval-chains-forbidden"
        title="Akses Approval Chains Ditolak"
        description="Halaman konfigurasi rantai approval hanya dapat diakses oleh role dengan izin approvals.manage."
        backHref="/approvals"
        backLabel="Kembali ke Approvals"
      />
    )
  }

  return <ApprovalChainsManager />
}
