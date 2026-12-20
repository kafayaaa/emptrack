import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import { NotificationsPanel } from "@/features/notifications"
import { resolveLocale } from "@/i18n/config"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "notifications.meta" })

  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: "/notifications",
    },
  }
}

export default function NotificationsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <NotificationsPanel />
    </div>
  )
}
