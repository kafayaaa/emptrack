import Link from "next/link"
import { TerminalIcon } from "lucide-react"

import type { LandingContent } from "../content"

export interface LandingFooterProps {
  content: LandingContent
  isAuthenticated: boolean
  currentYear: number
}

export function LandingFooter({ content, isAuthenticated, currentYear }: LandingFooterProps) {
  const authHref = isAuthenticated ? "/dashboard" : "/login"
  const authLabel = isAuthenticated ? content.footer.openWorkspace : content.footer.signIn

  return (
    <footer className="border-t border-border/60 bg-muted/20">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <TerminalIcon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight text-foreground">EmpTrack</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {content.footer.tagline}
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              {content.footer.navHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <a
                  href="#fitur"
                  className="transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {content.nav.features}
                </a>
              </li>
              <li>
                <a
                  href="#arsitektur"
                  className="transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {content.nav.architecture}
                </a>
              </li>
              <li>
                <a
                  href="#tech-stack"
                  className="transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {content.nav.techStack}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              {content.footer.workspaceHeading}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link
                  href={authHref}
                  className="transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {authLabel}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            &copy; {currentYear} {content.footer.rights}
          </p>
          <p>{content.footer.portfolioNote}</p>
        </div>
      </div>
    </footer>
  )
}
