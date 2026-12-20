import { createTranslator } from "next-intl"
import idMessages from "../../messages/id.json"
import enMessages from "../../messages/en.json"
import { APP_TIME_ZONE, DEFAULT_LOCALE, resolveLocale, type Locale } from "@/i18n/config"

const TEST_MESSAGES = {
  id: idMessages,
  en: enMessages,
} as const

let currentTestServerLocale: Locale = DEFAULT_LOCALE

export function setTestServerLocale(locale: Locale): void {
  currentTestServerLocale = locale
}

export function resetTestServerLocale(): void {
  currentTestServerLocale = DEFAULT_LOCALE
}

export async function getLocale(): Promise<Locale> {
  return currentTestServerLocale
}

export async function getMessages(options?: { locale?: string }) {
  const locale = resolveLocale(options?.locale ?? currentTestServerLocale)
  return TEST_MESSAGES[locale]
}

export async function getTimeZone(): Promise<string> {
  return APP_TIME_ZONE
}

export async function getTranslations(input?: string | { locale?: string; namespace?: string }) {
  const locale = resolveLocale(
    typeof input === "object" && input?.locale ? input.locale : currentTestServerLocale,
  )
  const namespace = typeof input === "string" ? input : input?.namespace

  return createTranslator({
    locale,
    messages: TEST_MESSAGES[locale],
    namespace: namespace as never,
    timeZone: APP_TIME_ZONE,
  })
}

export async function getRequestConfig(fn: unknown) {
  return fn
}
