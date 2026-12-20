import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { LandingContent } from "../content"

export interface LandingCtaBannerProps {
  cta: LandingContent["cta"]
  isAuthenticated: boolean
}

export function LandingCtaBanner({ cta, isAuthenticated }: LandingCtaBannerProps) {
  const primaryHref = isAuthenticated ? "/dashboard" : "/login"
  const primaryLabel = isAuthenticated ? cta.primaryDashboard : cta.primaryLogin

  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground shadow-lg sm:px-12 sm:py-16">
          {/* Subtle decorative highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary-foreground/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-primary-foreground/10 blur-3xl"
          />

          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-primary-foreground/80 uppercase">
                {cta.eyebrow}
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                {cta.title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-primary-foreground/85">
                {cta.description}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Link
                href={primaryHref}
                data-testid="banner-primary-cta"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "h-11 gap-2 px-6 text-sm font-semibold shadow-sm",
                )}
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a
                href="#arsitektur"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "lg" }),
                  "h-11 border border-primary-foreground/25 px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground",
                )}
              >
                {cta.secondary}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
