import type { Metadata, Viewport } from "next"
import { DM_Sans, Geist_Mono } from "next/font/google"
import { getLocale, getMessages, getTranslations } from "next-intl/server"
import "./globals.css"
import { cn } from "@/lib/utils"
import { Providers } from "@/components/shared/providers"
import { OPEN_GRAPH_LOCALE, resolveLocale } from "@/i18n/config"
import type { AppMessages } from "@/i18n/messages"
import { env } from "@/lib/env"

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" })

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "common.meta" })
  const alternateLocale = locale === "id" ? [OPEN_GRAPH_LOCALE.en] : [OPEN_GRAPH_LOCALE.id]

  return {
    // metadataBase wajib agar URL relatif (og:image, canonical) menjadi absolut untuk crawler.
    metadataBase: new URL(env.NEXT_PUBLIC_APP_URL),
    title: {
      default: t("defaultTitle"),
      template: "%s | EmpTrack",
    },
    description: t("defaultDescription"),
    applicationName: "EmpTrack",
    openGraph: {
      type: "website",
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale,
      siteName: "EmpTrack",
      title: t("ogTitle"),
      description: t("defaultDescription"),
    },
    twitter: { card: "summary_large_image" },
  }
}

// themeColor per skema warna membuat address bar mobile mengikuti tema.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  colorScheme: "light dark",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = resolveLocale(await getLocale())
  const messages = (await getMessages()) as AppMessages
  const t = await getTranslations({ locale, namespace: "common" })

  return (
    // lang disinkronkan dengan locale aktif dari cookie NEXT_LOCALE.
    // suppressHydrationWarning di <html> karena next-themes menambah class "dark" sebelum hydration.
    <html lang={locale} suppressHydrationWarning>
      <body
        className={cn("min-h-dvh font-sans antialiased", dmSans.variable, geistMono.variable)}
        suppressHydrationWarning
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:ring-2 focus:ring-ring"
        >
          {t("skipToMain")}
        </a>
        <Providers locale={locale} messages={messages}>
          {children}
        </Providers>
      </body>
    </html>
  )
}
