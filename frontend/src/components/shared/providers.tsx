"use client"

import { QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { NuqsAdapter } from "nuqs/adapters/next/app"

import { LocaleProvider, type Locale } from "@/i18n"
import type { AppMessages } from "@/i18n/messages"
import { ThemeProvider } from "./theme-provider"
import { getQueryClient } from "@/lib/query-client"
import { TooltipProvider } from "../ui/tooltip"
import { Toaster } from "../ui/sonner"

export interface ProvidersProps {
  locale: Locale
  messages: AppMessages
  children: React.ReactNode
}

export function Providers({ locale, messages, children }: ProvidersProps) {
  // Tidak perlu useState: getQueryClient() sudah menangani server vs browser.
  const queryClient = getQueryClient()

  return (
    <LocaleProvider initialLocale={locale} initialMessages={messages}>
      {/* attribute="class"          -> tema ditandai lewat class "dark" di <html> (cocok dengan Tailwind)
            defaultTheme="system"      -> ikuti OS pada kunjungan pertama
            disableTransitionOnChange  -> matikan transition sesaat saat ganti tema, supaya tidak ada
                                          "kedip" warna di tabel/kartu yang banyak */}
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        {/* NuqsAdapter menghubungkan nuqs dengan router App Router Next.js. Tanpanya,
            useQueryState (page, filter, sort di URL) akan error. */}
        <NuqsAdapter>
          <QueryClientProvider client={queryClient}>
            <TooltipProvider>{children}</TooltipProvider>
            <Toaster richColors closeButton position="top-right" />
            {/* Otomatis tidak ikut ke bundle production. */}
            <ReactQueryDevtools initialIsOpen={false} />
          </QueryClientProvider>
        </NuqsAdapter>
      </ThemeProvider>
    </LocaleProvider>
  )
}
