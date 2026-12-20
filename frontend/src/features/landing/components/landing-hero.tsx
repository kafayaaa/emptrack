import Link from "next/link"
import { ArrowDownRight, ArrowRight, CheckCircle2, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { LandingContent } from "../content"
import { HeroDashboardPreview } from "./hero-dashboard-preview"

export interface LandingHeroProps {
  hero: LandingContent["hero"]
  isAuthenticated: boolean
}

export function LandingHero({ hero, isAuthenticated }: LandingHeroProps) {
  const primaryHref = isAuthenticated ? "/dashboard" : "/login"
  const primaryLabel = isAuthenticated ? hero.primaryCtaDashboard : hero.primaryCtaLogin

  return (
    <section className="relative overflow-hidden border-b border-border/60">
      {/* Subtle masked architectural grid & radial primary wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_0%,black_20%,transparent_100%)] bg-[size:44px_44px] opacity-35 dark:opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,var(--brand-primary-400)_0%,transparent_70%)] opacity-15 dark:opacity-20"
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
        <div className="flex flex-col items-start lg:col-span-6">
          <Badge
            variant="outline"
            className="h-auto gap-1.5 rounded-full border-primary/25 bg-primary/8 px-3 py-1 text-xs font-medium whitespace-normal text-primary"
          >
            <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{hero.eyebrow}</span>
          </Badge>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-balance text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
            {hero.headlineStart}
            <span className="text-primary">{hero.headlineAccent}</span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {hero.description}
          </p>

          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <Link
              href={primaryHref}
              data-testid="hero-primary-cta"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 gap-2 px-6 text-sm font-semibold shadow-sm",
              )}
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>

            <a
              href="#fitur"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 gap-2 px-6 text-sm font-semibold",
              )}
            >
              <span>{hero.secondaryCta}</span>
              <ArrowDownRight className="size-4" aria-hidden="true" />
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-xs font-medium text-muted-foreground sm:text-sm">
            {hero.trustPoints.map((point) => (
              <li key={point} className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <HeroDashboardPreview preview={hero.preview} />
        </div>
      </div>
    </section>
  )
}
