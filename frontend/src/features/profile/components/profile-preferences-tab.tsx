"use client"

import * as React from "react"
import { Check, Globe, Laptop, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAppLocale, type Locale } from "@/i18n"
import { cn } from "@/lib/utils"

const emptySubscribe = () => () => {}

function useIsMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
}

export function ProfilePreferencesTab() {
  const { theme, setTheme } = useTheme()
  const { locale, isSwitching, setLocale } = useAppLocale()
  const t = useTranslations("profile.preferences")
  const tLang = useTranslations("common.language")
  const isMounted = useIsMounted()

  const activeTheme = isMounted ? (theme ?? "system") : "system"

  const themeOptions = [
    {
      value: "light" as const,
      label: t("themeLight"),
      description: t("themeLightDesc"),
      icon: Sun,
    },
    {
      value: "dark" as const,
      label: t("themeDark"),
      description: t("themeDarkDesc"),
      icon: Moon,
    },
    {
      value: "system" as const,
      label: t("themeSystem"),
      description: t("themeSystemDesc"),
      icon: Laptop,
    },
  ]

  const languageOptions: {
    value: Locale
    label: string
    description: string
    badge: string
  }[] = [
    {
      value: "id",
      label: t("languageId"),
      description: t("languageIdDesc"),
      badge: "ID",
    },
    {
      value: "en",
      label: t("languageEn"),
      description: t("languageEnDesc"),
      badge: "EN",
    },
  ]

  function handleSelectTheme(value: "light" | "dark" | "system") {
    setTheme(value)
    const label =
      value === "light" ? t("themeLight") : value === "dark" ? t("themeDark") : t("themeSystem")
    toast.success(t("themeChanged", { theme: label }))
  }

  async function handleSelectLanguage(value: Locale) {
    try {
      await setLocale(value)
      toast.success(value === "id" ? tLang("savedId") : tLang("savedEn"))
    } catch {
      toast.error(tLang("saveFailed"))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card data-testid="profile-theme-preferences-card">
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            {t("themeTitle")}
          </CardTitle>
          <CardDescription>{t("themeDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {themeOptions.map((option) => {
            const Icon = option.icon
            const isActive = activeTheme === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectTheme(option.value)}
                aria-pressed={isActive}
                data-testid={`pref-theme-${option.value}`}
                className={cn(
                  "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none",
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-border/60 bg-background hover:bg-muted/40",
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <div
                    className={cn(
                      "flex size-9 items-center justify-center rounded-lg",
                      isActive ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  {isActive && <Check className="size-4 text-primary" aria-hidden="true" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{option.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{option.description}</p>
                </div>
              </button>
            )
          })}
        </CardContent>
      </Card>

      <Card data-testid="profile-language-preferences-card">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Globe className="size-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle as="h2" className="text-base">
                {t("languageTitle")}
              </CardTitle>
              <CardDescription>{t("languageDesc")}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {languageOptions.map((option) => {
            const isActive = locale === option.value
            return (
              <button
                key={option.value}
                type="button"
                disabled={isSwitching}
                onClick={() => void handleSelectLanguage(option.value)}
                aria-pressed={isActive}
                data-testid={`pref-lang-${option.value}`}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none disabled:cursor-wait disabled:opacity-70",
                  isActive
                    ? "border-primary bg-primary/5"
                    : "border-border/60 bg-background hover:bg-muted/40",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold",
                      isActive ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                    )}
                  >
                    {option.badge}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{option.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{option.description}</p>
                  </div>
                </div>
                {isActive && (
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
