"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Menu, TerminalIcon } from "lucide-react"

import { ThemeToggle } from "@/components/shared/theme-toggle"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import type { LandingContent, LandingLocale } from "../content"
import { LanguageSwitcher } from "./language-switcher"

export interface LandingNavbarProps {
  content: LandingContent
  locale: LandingLocale
  onLocaleChange: (locale: LandingLocale) => void
  isAuthenticated: boolean
}

export function LandingNavbar({
  content,
  locale,
  onLocaleChange,
  isAuthenticated,
}: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false)

  const authHref = isAuthenticated ? "/dashboard" : "/login"
  const authLabel = isAuthenticated ? content.nav.dashboard : content.nav.login

  const navItems = [
    { href: "#fitur", label: content.nav.features },
    { href: "#arsitektur", label: content.nav.architecture },
    { href: "#tech-stack", label: content.nav.techStack },
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label={content.nav.homeAria}
          className="flex shrink-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <TerminalIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold tracking-tight text-foreground">EmpTrack</span>
        </Link>

        <nav aria-label={content.nav.primaryNavAria} className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher
            locale={locale}
            onLocaleChange={onLocaleChange}
            ariaLabel={content.meta.switchLanguageAria}
          />
          <ThemeToggle />

          <Link
            href={authHref}
            data-testid="navbar-auth-cta"
            className={cn(buttonVariants({ size: "sm" }), "hidden h-9 gap-1.5 px-4 sm:inline-flex")}
          >
            <span>{authLabel}</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={content.nav.openMenuAria}
                  className="md:hidden"
                >
                  <Menu className="size-4" aria-hidden="true" />
                </Button>
              }
            />
            <SheetContent side="right" className="w-[82vw] max-w-xs gap-0 p-0">
              <SheetHeader className="border-b border-border/60 p-5 text-left">
                <SheetTitle className="flex items-center gap-2 text-base font-bold">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <TerminalIcon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span>{content.nav.menuTitle}</span>
                </SheetTitle>
                <SheetDescription>{content.nav.menuDescription}</SheetDescription>
              </SheetHeader>

              <nav aria-label={content.nav.primaryNavAria} className="flex flex-col gap-1 p-4">
                {navItems.map((item) => (
                  <SheetClose
                    key={item.href}
                    render={
                      <a
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      />
                    }
                  >
                    {item.label}
                  </SheetClose>
                ))}
              </nav>

              <div className="mt-auto border-t border-border/60 p-4">
                <Link
                  href={authHref}
                  onClick={() => setMobileOpen(false)}
                  className={cn(buttonVariants({ size: "default" }), "w-full gap-2")}
                >
                  <span>{authLabel}</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
