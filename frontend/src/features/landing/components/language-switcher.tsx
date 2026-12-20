"use client"

import { Globe } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LANDING_LOCALE_OPTIONS, type LandingLocale } from "../content"

export interface LanguageSwitcherProps {
  locale: LandingLocale
  onLocaleChange: (locale: LandingLocale) => void
  ariaLabel: string
}

export function LanguageSwitcher({ locale, onLocaleChange, ariaLabel }: LanguageSwitcherProps) {
  const currentOption =
    LANDING_LOCALE_OPTIONS.find((option) => option.value === locale) ?? LANDING_LOCALE_OPTIONS[0]!

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={ariaLabel}
            data-testid="language-switcher-trigger"
            className="h-9 gap-1.5 px-2.5 font-medium"
          >
            <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>{currentOption.shortLabel}</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => {
            if (value === "id" || value === "en") {
              onLocaleChange(value)
            }
          }}
        >
          {LANDING_LOCALE_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
