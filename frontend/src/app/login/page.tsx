import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { LanguageSwitcher } from "@/components/shared/language-switcher"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { LoginForm } from "@/features/auth"
import { resolveLocale } from "@/i18n/config"
import { isAuthExpiryReason, sanitizeRedirectPath } from "@/lib/auth-cookie"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "auth.meta" })

  return {
    title: t("title"),
    description: t("description"),
  }
}

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string; reason?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const redirectPath = sanitizeRedirectPath(params.redirect, "/dashboard")
  const reason = isAuthExpiryReason(params.reason) ? params.reason : undefined

  return (
    <main
      id="main-content"
      className="relative flex min-h-screen flex-1 flex-col items-center justify-center bg-muted/30 p-4"
    >
      <div className="fixed top-4 right-4 flex items-center gap-2">
        <LanguageSwitcher showToast />
        <ThemeToggle />
      </div>
      <LoginForm redirectPath={redirectPath} reason={reason} />
    </main>
  )
}
