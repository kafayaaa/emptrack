import * as React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ProfileSkeleton, ProfileView, type ProfileTabKey } from "@/features/profile"
import { getProfileServer } from "@/features/profile/api/profile.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Profil",
  description: "Kelola informasi akun, password, sesi aktif, dan preferensi EmpTrack Anda.",
  alternates: {
    canonical: "/profile",
  },
}

function resolveInitialTab(raw?: string): ProfileTabKey {
  if (raw === "security" || raw === "preferences" || raw === "account") {
    return raw
  }
  return "account"
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const initialTab = resolveInitialTab(params.tab)

  let initialData
  try {
    initialData = await getProfileServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason, redirect: "/profile" }))
    }
    throw error
  }

  return (
    <React.Suspense fallback={<ProfileSkeleton />}>
      <ProfileView initialData={initialData} initialTab={initialTab} />
    </React.Suspense>
  )
}
