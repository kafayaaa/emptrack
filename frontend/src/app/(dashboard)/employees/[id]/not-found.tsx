import * as React from "react"
import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import Link from "next/link"
import { ArrowLeft, UserX } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { resolveLocale } from "@/i18n/config"

export async function generateMetadata(): Promise<Metadata> {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "errors.notFound" })

  return {
    title: t("employeeTitle"),
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function EmployeeNotFound() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "errors.notFound" })
  const tEmployees = await getTranslations({ locale, namespace: "employees.detail" })

  return (
    <div
      data-testid="employee-not-found"
      role="region"
      aria-label={t("employeeAria")}
      className="flex min-h-100 flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center"
    >
      <div
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground"
      >
        <UserX className="size-7" />
      </div>

      <h1 className="mt-4 text-lg font-semibold text-foreground">{t("employeeTitle")}</h1>

      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{t("employeeDescription")}</p>

      <div className="mt-6">
        <Link
          href="/employees"
          className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-2")}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {tEmployees("backToEmployees")}
        </Link>
      </div>
    </div>
  )
}
