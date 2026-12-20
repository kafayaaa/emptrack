import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { LandingPageClient } from "./landing-page-client"
import { withIntl } from "@/test/i18n-test-utils"

vi.mock("@/components/shared/theme-toggle", () => ({
  ThemeToggle: () => <button type="button">Theme</button>,
}))

describe("LandingPageClient (EMPTRACK-198)", () => {
  it("menampilkan CTA ke /login untuk pengunjung baru serta seluruh struktur showcase wajib", () => {
    const html = renderToStaticMarkup(
      withIntl(<LandingPageClient isAuthenticated={false} currentYear={2026} />),
    )

    // Skip-link landmark & anchor navigasi
    expect(html).toContain('id="main-content"')
    expect(html).toContain('id="fitur"')
    expect(html).toContain('id="arsitektur"')
    expect(html).toContain('id="tech-stack"')

    // CTA pengunjung baru mengarah ke /login
    expect(html).toContain('data-testid="navbar-auth-cta"')
    expect(html).toContain('data-testid="hero-primary-cta"')
    expect(html).toContain('data-testid="banner-primary-cta"')
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('href="/dashboard"')

    // 6 kartu fitur utama sesuai tiket EMPTRACK-198
    expect(html).toContain('data-testid="feature-card-virtualizedTable"')
    expect(html).toContain('data-testid="feature-card-rbac"')
    expect(html).toContain('data-testid="feature-card-assetAudit"')
    expect(html).toContain('data-testid="feature-card-approvalEngine"')
    expect(html).toContain('data-testid="feature-card-redisAnalytics"')
    expect(html).toContain('data-testid="feature-card-bffArchitecture"')

    // Kontrol switcher bahasa & tema + copyright footer
    expect(html).toContain('data-testid="language-switcher-trigger"')
    expect(html).toContain("ID")
    expect(html).toContain("2026")
  })

  it("menampilkan CTA ke /dashboard untuk pengguna yang sudah login", () => {
    const html = renderToStaticMarkup(
      withIntl(<LandingPageClient isAuthenticated={true} currentYear={2026} />),
    )

    expect(html).toContain('href="/dashboard"')
    expect(html).not.toContain('href="/login"')
    expect(html).toContain("Ke Dashboard")
  })

  it("merender konten Bahasa Inggris dengan benar saat locale diset ke en", () => {
    const html = renderToStaticMarkup(
      withIntl(
        <LandingPageClient isAuthenticated={false} currentYear={2026} defaultLocale="en" />,
        "en",
      ),
    )

    expect(html).toContain("One unified platform for ")
    expect(html).toContain("Sign In to Workspace")
    expect(html).toContain("50k+ Virtualized Tables")
    expect(html).toContain("EN")
  })
})
