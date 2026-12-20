"use client"

import * as React from "react"
import { useLocale } from "next-intl"
import { formatDate, formatDateTime } from "@/lib/date"
import { formatCurrency, formatNumber } from "@/lib/format"
import { getIntlLocaleTag, resolveLocale, type Locale } from "./config"

export interface LocaleFormatters {
  locale: Locale
  intlLocale: string
  formatDate: (dateString: string, options?: Intl.DateTimeFormatOptions) => string
  formatDateTime: (dateString?: string | null, options?: Intl.DateTimeFormatOptions) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
  formatCurrency: (amount?: number | null) => string
}

export function useFormatters(): LocaleFormatters {
  const rawLocale = useLocale()
  const locale = resolveLocale(rawLocale)
  const intlLocale = getIntlLocaleTag(locale)

  return React.useMemo(
    () => ({
      locale,
      intlLocale,
      formatDate: (dateString: string, options?: Intl.DateTimeFormatOptions) =>
        formatDate(dateString, locale, options),
      formatDateTime: (dateString?: string | null, options?: Intl.DateTimeFormatOptions) =>
        formatDateTime(dateString, locale, options),
      formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
        formatNumber(value, locale, options),
      formatCurrency: (amount?: number | null) => formatCurrency(amount, locale),
    }),
    [intlLocale, locale],
  )
}
