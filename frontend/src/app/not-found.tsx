import { FileQuestion, Home } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import Link from "next/link"
import { resolveLocale } from "@/i18n/config"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "errors.notFound" })
  return { title: t("title") }
}

export default async function NotFound() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "errors.notFound" })
  const tCommon = await getTranslations({ locale, namespace: "common" })

  return (
    <main
      id="main-content"
      className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center"
    >
      <div
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground ring-1 ring-border/50"
      >
        <FileQuestion className="size-8 stroke-[1.75]" />
      </div>

      <div className="space-y-1.5">
        <span className="inline-block rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-semibold text-primary">
          {t("badge")}
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">{t("description")}</p>
      </div>

      <div className="pt-2">
        <Link href="/dashboard" className={cn(buttonVariants({ size: "default" }), "gap-2")}>
          <Home className="size-4" />
          <span>{tCommon("backToDashboard")}</span>
        </Link>
      </div>
    </main>
  )
}
