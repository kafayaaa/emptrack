import type { Metadata } from "next"
import { LandingPageClient } from "@/features/landing"
import { isLandingAuthenticated } from "@/features/landing/lib/landing-auth.server"

export const metadata: Metadata = {
  title: {
    absolute: "EmpTrack — Platform Manajemen Karyawan, Aset & Approval",
  },
  description:
    "Platform operasional enterprise full-stack untuk manajemen 50.000+ karyawan, inventaris aset dengan audit trail JSONB, analitik ter-cache Redis, dan approval multi-level berbasis arsitektur BFF.",
  keywords: [
    "EmpTrack",
    "manajemen karyawan",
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
    locale: "id_ID",
    alternateLocale: ["en_US"],
    siteName: "EmpTrack",
    title: "EmpTrack — Platform Manajemen Karyawan, Aset & Approval",
    description:
      "Kelola 50.000+ data karyawan, aset perusahaan berjejak audit JSONB imutabel, analitik Redis, dan mesin approval multi-level dalam satu platform.",
  },
  twitter: {
    card: "summary_large_image",
    title: "EmpTrack — Platform Manajemen Karyawan, Aset & Approval",
    description:
      "Kelola 50.000+ data karyawan, aset perusahaan berjejak audit JSONB imutabel, analitik Redis, dan mesin approval multi-level.",
  },
}

export default async function HomePage() {
  const isAuthenticated = await isLandingAuthenticated()
  const currentYear = new Date().getFullYear()

  return <LandingPageClient isAuthenticated={isAuthenticated} currentYear={currentYear} />
}
