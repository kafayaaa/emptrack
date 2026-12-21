import Link from "next/link"
import { getLocale, getTranslations } from "next-intl/server"
import { ArrowLeft, FileQuestion } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { resolveLocale } from "@/i18n/config"

export default async function ApprovalNotFound() {
  const locale = resolveLocale(await getLocale())
  const t = await getTranslations({ locale, namespace: "errors.notFound" })
  const tApprovals = await getTranslations({ locale, namespace: "approvals.detail" })

  return (
    <section className="flex min-h-[350px] flex-col items-center justify-center rounded-xl border border-border bg-card p-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <FileQuestion className="size-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-foreground">{t("approvalTitle")}</h1>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{t("approvalDescription")}</p>
      <Link
        href="/approvals"
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-6 gap-2")}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>{tApprovals("back")}</span>
      </Link>
    </section>
  )
}
