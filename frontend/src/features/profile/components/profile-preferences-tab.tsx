"use client"

import * as React from "react"
import { Check, Globe, Laptop, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const LOCALE_STORAGE_KEY = "emptrack_locale"
const LOCALE_EVENT = "emptrack-locale-change"

const THEME_OPTIONS = [
  {
    value: "light",
    label: "Terang",
    description: "Tampilan cerah untuk ruangan terang.",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Gelap",
    description: "Mengurangi silau di lingkungan minim cahaya.",
    icon: Moon,
  },
  {
    value: "system",
    label: "Ikuti Sistem",
    description: "Menyesuaikan otomatis dengan tema perangkat Anda.",
    icon: Laptop,
  },
] as const

const LANGUAGE_OPTIONS = [
  {
    value: "id",
    label: "Bahasa Indonesia",
    description: "Tampilan utama dalam Bahasa Indonesia.",
    badge: "ID",
  },
  {
    value: "en",
    label: "English",
    description: "Simpan preferensi Bahasa Inggris untuk antarmuka.",
    badge: "EN",
  },
] as const

const emptySubscribe = () => () => {}

function useIsMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
}

function subscribeLocale(callback: () => void) {
  if (typeof window === "undefined") return () => {}
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      callback()
    }
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener(LOCALE_EVENT, callback)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener(LOCALE_EVENT, callback)
  }
}

function getStoredLocale(): "id" | "en" {
  if (typeof window === "undefined") return "id"
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === "en" ? "en" : "id"
  } catch {
    return "id"
  }
}

export function ProfilePreferencesTab() {
  const { theme, setTheme } = useTheme()
  const isMounted = useIsMounted()
  const storedLocale = React.useSyncExternalStore<"id" | "en">(
    subscribeLocale,
    getStoredLocale,
    () => "id",
  )

  const activeTheme = isMounted ? (theme ?? "system") : "system"

  function handleSelectTheme(value: "light" | "dark" | "system") {
    setTheme(value)
    toast.success(
      `Tema tampilan diubah ke ${value === "light" ? "Terang" : value === "dark" ? "Gelap" : "Ikuti Sistem"}.`,
    )
  }

  function handleSelectLanguage(value: "id" | "en") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, value)
      window.dispatchEvent(new Event(LOCALE_EVENT))
      toast.success(
        value === "id"
          ? "Preferensi bahasa disimpan ke Bahasa Indonesia."
          : "Preferensi bahasa disimpan ke English.",
      )
    } catch {
      toast.error("Gagal menyimpan preferensi bahasa di browser ini.")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card data-testid="profile-theme-preferences-card">
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            Tampilan & Tema
          </CardTitle>
          <CardDescription>
            Pilih skema warna antarmuka yang paling nyaman untuk perangkat Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {THEME_OPTIONS.map((option) => {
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
                Bahasa Antarmuka
              </CardTitle>
              <CardDescription>
                Atur preferensi bahasa untuk sesi browser ini. Terjemahan menyeluruh seluruh modul
                sedang disiapkan pada pembaruan multi-bahasa berikutnya.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LANGUAGE_OPTIONS.map((option) => {
            const isActive = storedLocale === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectLanguage(option.value)}
                aria-pressed={isActive}
                data-testid={`pref-lang-${option.value}`}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none",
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
