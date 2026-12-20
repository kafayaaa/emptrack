"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { NextIntlClientProvider, useLocale } from "next-intl"
import {
  APP_TIME_ZONE,
  DEFAULT_LOCALE,
  isLocale,
  resolveLocale,
  writeLocaleCookie,
  type Locale,
} from "./config"
import { loadMessages, type AppMessages } from "./messages"

export interface AppLocaleContextValue {
  locale: Locale
  isSwitching: boolean
  setLocale: (nextLocale: Locale) => Promise<void>
}

const AppLocaleContext = React.createContext<AppLocaleContextValue | null>(null)

export interface LocaleProviderProps {
  initialLocale: Locale
  initialMessages: AppMessages
  children: React.ReactNode
}

export function LocaleProvider({ initialLocale, initialMessages, children }: LocaleProviderProps) {
  const router = useRouter()
  const [locale, setLocaleState] = React.useState<Locale>(initialLocale)
  const [messages, setMessages] = React.useState<AppMessages>(initialMessages)
  const [isPending, startTransition] = React.useTransition()
  const [isLoadingDict, setIsLoadingDict] = React.useState(false)

  // Sinkronkan atribut lang pada elemen <html> setiap kali locale aktif berubah
  React.useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale
    }
  }, [locale])

  const setLocale = React.useCallback(
    async (nextLocale: Locale) => {
      if (!isLocale(nextLocale) || nextLocale === locale) {
        return
      }

      setIsLoadingDict(true)
      try {
        const nextMessages = await loadMessages(nextLocale)
        writeLocaleCookie(nextLocale)
        setLocaleState(nextLocale)
        setMessages(nextMessages)
        // Refresh server components (metadata <title>, SSR labels) tanpa full reload
        startTransition(() => {
          router.refresh()
        })
      } finally {
        setIsLoadingDict(false)
      }
    },
    [locale, router],
  )

  const contextValue = React.useMemo<AppLocaleContextValue>(
    () => ({
      locale,
      isSwitching: isLoadingDict || isPending,
      setLocale,
    }),
    [isLoadingDict, isPending, locale, setLocale],
  )

  return (
    <AppLocaleContext.Provider value={contextValue}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone={APP_TIME_ZONE}>
        {children}
      </NextIntlClientProvider>
    </AppLocaleContext.Provider>
  )
}

export function useAppLocale(): AppLocaleContextValue {
  const ctx = React.useContext(AppLocaleContext)
  const intlLocale = useLocale()
  const fallbackLocale = resolveLocale(intlLocale ?? DEFAULT_LOCALE)

  const fallbackSetLocale = React.useCallback(async (nextLocale: Locale) => {
    if (!isLocale(nextLocale)) return
    writeLocaleCookie(nextLocale)
  }, [])

  return React.useMemo<AppLocaleContextValue>(() => {
    if (ctx) return ctx
    return {
      locale: fallbackLocale,
      isSwitching: false,
      setLocale: fallbackSetLocale,
    }
  }, [ctx, fallbackLocale, fallbackSetLocale])
}
