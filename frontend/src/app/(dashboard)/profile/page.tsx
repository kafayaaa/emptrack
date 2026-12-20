import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"
import { ProfileSkeleton, ProfileView, type ProfileTabKey } from "@/features/profile"
import { getProfileServer } from "@/features/profile/api/profile.server"
import { resolveLocale } from "@/i18n/config"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "profile.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/profile",
    },
  }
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
