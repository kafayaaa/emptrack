import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NextIntlClientProvider } from "next-intl"
import idMessages from "../../messages/id.json"
import enMessages from "../../messages/en.json"
import { APP_TIME_ZONE, type Locale } from "@/i18n/config"

const TEST_MESSAGES = {
  id: idMessages,
  en: enMessages,
} as const

export interface TestIntlProviderProps {
  locale?: Locale
  children: React.ReactNode
}

export function TestIntlProvider({ locale = "id", children }: TestIntlProviderProps) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={TEST_MESSAGES[locale]}
      timeZone={APP_TIME_ZONE}
    >
      {children}
    </NextIntlClientProvider>
  )
}

export function withIntl(node: React.ReactElement, locale: Locale = "id"): React.ReactElement {
  return <TestIntlProvider locale={locale}>{node}</TestIntlProvider>
}

export function renderWithIntl(node: React.ReactElement, locale: Locale = "id"): string {
  return renderToStaticMarkup(withIntl(node, locale))
}
