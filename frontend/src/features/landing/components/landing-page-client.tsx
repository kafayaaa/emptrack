"use client"

import * as React from "react"

import { LANDING_CONTENT, type LandingLocale } from "../content"
import { LandingArchitecture } from "./landing-architecture"
import { LandingCtaBanner } from "./landing-cta-banner"
import { LandingFeatures } from "./landing-features"
import { LandingFooter } from "./landing-footer"
import { LandingHero } from "./landing-hero"
import { LandingNavbar } from "./landing-navbar"
import { LandingStatsStrip } from "./landing-stats-strip"
import { LandingTechStack } from "./landing-tech-stack"

export interface LandingPageClientProps {
  isAuthenticated: boolean
  currentYear: number
  defaultLocale?: LandingLocale
}

export function LandingPageClient({
  isAuthenticated,
  currentYear,
  defaultLocale = "id",
}: LandingPageClientProps) {
  const [locale, setLocale] = React.useState<LandingLocale>(defaultLocale)
  const content = LANDING_CONTENT[locale]

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LandingNavbar
        content={content}
        locale={locale}
        onLocaleChange={setLocale}
        isAuthenticated={isAuthenticated}
      />

      <main id="main-content" className="flex-1">
        <LandingHero hero={content.hero} isAuthenticated={isAuthenticated} />
        <LandingStatsStrip stats={content.stats} />
        <LandingFeatures features={content.features} />
        <LandingArchitecture architecture={content.architecture} />
        <LandingTechStack techStack={content.techStack} />
        <LandingCtaBanner cta={content.cta} isAuthenticated={isAuthenticated} />
      </main>

      <LandingFooter
        content={content}
        isAuthenticated={isAuthenticated}
        currentYear={currentYear}
      />
    </div>
  )
}
