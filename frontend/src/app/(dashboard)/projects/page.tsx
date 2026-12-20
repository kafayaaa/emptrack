import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AccessDeniedCard } from "@/components/shared/access-denied-card"
import { PERMISSIONS, hasPermission } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { ProjectsManager } from "@/features/master-data"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Projects",
  description: "Manajemen portofolio proyek organisasi EmpTrack.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function ProjectsPage() {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/projects" }))
    }
    throw error
  }

  if (!hasPermission(user, PERMISSIONS.projectsView)) {
    return (
      <AccessDeniedCard
        data-testid="projects-forbidden"
        title="Akses Proyek Ditolak"
        description="Halaman manajemen proyek hanya dapat diakses oleh role dengan izin projects.view."
        backHref="/dashboard"
        backLabel="Kembali ke Dashboard"
      />
    )
  }

  return <ProjectsManager />
}
