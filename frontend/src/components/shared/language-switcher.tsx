"use client"

import { Globe } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LOCALE_OPTIONS, isLocale, useAppLocale, type Locale } from "@/i18n"

export interface LanguageSwitcherProps {
  /**
   * Optional controlled locale override. When omitted, reads from active LocaleProvider.
   */
  locale?: Locale
  /**
   * Optional controlled locale change handler. When omitted, updates NEXT_LOCALE cookie & provider.
   */
  onLocaleChange?: (locale: Locale) => void
  /**
   * Optional accessible label override.
   */
  ariaLabel?: string
  /**
   * Show toast confirmation when changing language via the shared provider.
   */
  showToast?: boolean
  /**
   * Optional className for trigger button.
   */
  className?: string
  /**
   * Menu alignment.
   */
  align?: "start" | "center" | "end"
}

export function LanguageSwitcher({
  locale: controlledLocale,
  onLocaleChange,
  ariaLabel,
  showToast = false,
  className,
  align = "end",
}: LanguageSwitcherProps) {
  const t = useTranslations("common.language")
  const { locale: activeLocale, isSwitching, setLocale } = useAppLocale()

  const locale = controlledLocale ?? activeLocale
  const currentOption =
    LOCALE_OPTIONS.find((option) => option.value === locale) ?? LOCALE_OPTIONS[0]

  const handleChange = async (value: string) => {
    if (!isLocale(value)) return
    if (onLocaleChange) {
      onLocaleChange(value)
      return
    }
    try {
      await setLocale(value)
      if (showToast) {
        toast.success(value === "id" ? t("savedId") : t("savedEn"))
      }
    } catch {
      if (showToast) {
        toast.error(t("saveFailed"))
      }
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={isSwitching}
            aria-label={ariaLabel ?? t("switchAria")}
            data-testid="language-switcher-trigger"
            className={className ?? "h-9 gap-1.5 px-2.5 font-medium"}
          >
            <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>{currentOption.shortLabel}</span>
          </Button>
        }
      />
      <DropdownMenuContent align={align}>
        <DropdownMenuRadioGroup value={locale} onValueChange={(value) => void handleChange(value)}>
          {LOCALE_OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              data-testid={`language-option-${option.value}`}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
