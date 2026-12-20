import type { Metadata } from "next"
import { getLocale } from "next-intl/server"
import { LandingPageClient } from "@/features/landing"
import { LANDING_CONTENT } from "@/features/landing/content"
import { isLandingAuthenticated } from "@/features/landing/lib/landing-auth.server"
import { OPEN_GRAPH_LOCALE, resolveLocale } from "@/i18n/config"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const meta = LANDING_CONTENT[locale].meta
  const alternateLocale = locale === "id" ? [OPEN_GRAPH_LOCALE.en] : [OPEN_GRAPH_LOCALE.id]

  return {
    title: {
      absolute: meta.title,
    },
    description: meta.description,
    keywords: [
      "EmpTrack",
      "employee management",
      "manajemen karyawan",
      "asset management",
      "manajemen aset",
      "approval workflow",
      "RBAC",
      "Next.js 16",
      "Laravel 13",
      "BFF architecture",
    ],
    alternates: {
      canonical: "/",
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: "website",
      url: "/",
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale,
      siteName: "EmpTrack",
      title: meta.title,
      description: meta.ogDescription,
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.twitterDescription,
    },
  }
}

export default async function HomePage() {
  const isAuthenticated = await isLandingAuthenticated()
  const currentYear = new Date().getFullYear()

  return <LandingPageClient isAuthenticated={isAuthenticated} currentYear={currentYear} />
}
