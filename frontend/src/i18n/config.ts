export const LOCALES = ["id", "en"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "id"

export const LOCALE_COOKIE_NAME = "NEXT_LOCALE"

export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

export const APP_TIME_ZONE = "Asia/Jakarta"

export const INTL_LOCALE_TAG: Record<Locale, string> = {
  id: "id-ID",
  en: "en-US",
}

export const OPEN_GRAPH_LOCALE: Record<Locale, string> = {
  id: "id_ID",
  en: "en_US",
}

export interface LocaleOption {
  value: Locale
  shortLabel: string
  label: string
  nativeLabel: string
}

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  {
    value: "id",
    shortLabel: "ID",
    label: "Bahasa Indonesia (ID)",
    nativeLabel: "Bahasa Indonesia",
  },
  {
    value: "en",
    shortLabel: "EN",
    label: "English (EN)",
    nativeLabel: "English",
  },
] as const

export function isLocale(value: unknown): value is Locale {
  return value === "id" || value === "en"
}

export function resolveLocale(value: unknown): Locale {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase()
    if (isLocale(normalized)) {
      return normalized
    }
  }
  return DEFAULT_LOCALE
}

export function getIntlLocaleTag(locale: Locale): string {
  return INTL_LOCALE_TAG[locale] ?? INTL_LOCALE_TAG[DEFAULT_LOCALE]
}

export function readLocaleFromCookieString(cookieString?: string | null): Locale {
  if (!cookieString) return DEFAULT_LOCALE
  const parts = cookieString.split(";")
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split("=")
    if (rawKey === LOCALE_COOKIE_NAME) {
      return resolveLocale(rest.join("="))
    }
  }
  return DEFAULT_LOCALE
}

export function writeLocaleCookie(locale: Locale): void {
  if (typeof document === "undefined") return
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
  document.documentElement.lang = locale
}
