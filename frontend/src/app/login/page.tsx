import type { Metadata } from "next"
import { LoginForm } from "@/features/auth"
import { sanitizeRedirectPath } from "@/lib/auth-cookie"

export const metadata: Metadata = {
  title: "Masuk | EmpTrack",
  description: "Masuk ke sistem manajemen karyawan dan inventaris EmpTrack.",
}

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const redirectPath = sanitizeRedirectPath(params.redirect, "/dashboard")

  return (
    <main className="flex min-h-screen flex-1 flex-col items-center justify-center bg-muted/30 p-4">
      <LoginForm redirectPath={redirectPath} />
    </main>
  )
}
