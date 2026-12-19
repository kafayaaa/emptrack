import type { Metadata } from "next"
import { LoginForm } from "@/features/auth"
import { isAuthExpiryReason, sanitizeRedirectPath } from "@/lib/auth-cookie"

export const metadata: Metadata = {
  title: "Masuk | EmpTrack",
  description: "Masuk ke sistem manajemen karyawan dan inventaris EmpTrack.",
}

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string; reason?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const redirectPath = sanitizeRedirectPath(params.redirect, "/dashboard")
  const reason = isAuthExpiryReason(params.reason) ? params.reason : undefined

  return (
    <main className="flex min-h-screen flex-1 flex-col items-center justify-center bg-muted/30 p-4">
      <LoginForm redirectPath={redirectPath} reason={reason} />
    </main>
  )
}
