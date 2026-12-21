"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, ShieldAlert } from "lucide-react"
import { useTranslations } from "next-intl"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface AccessDeniedCardProps {
  title?: string
  description?: string
  backHref?: string
  backLabel?: string
  "data-testid"?: string
}

export function AccessDeniedCard({
  title,
  description,
  backHref = "/dashboard",
  backLabel,
  "data-testid": testId = "access-denied-card",
}: AccessDeniedCardProps) {
  const t = useTranslations("common")
  const resolvedTitle = title ?? t("accessDenied.title")
  const resolvedDescription = description ?? t("accessDenied.description")
  const resolvedBackLabel = backLabel ?? t("backToDashboard")

  return (
    <section
      role="alert"
      data-testid={testId}
      aria-labelledby="access-denied-title"
      className="flex min-h-[350px] flex-col items-center justify-center rounded-xl border border-destructive/20 bg-card p-6 text-center shadow-2xs sm:min-h-[400px] sm:p-8"
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive sm:size-14">
        <ShieldAlert className="size-6 sm:size-7" aria-hidden="true" />
      </div>
      <h1
        id="access-denied-title"
        className="mt-4 text-base font-semibold text-foreground sm:text-lg"
      >
        {resolvedTitle}
      </h1>
      <p className="mt-1.5 max-w-md text-xs text-muted-foreground sm:text-sm">
        {resolvedDescription}
      </p>
      <div className="mt-6">
        <Link
          href={backHref}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{resolvedBackLabel}</span>
        </Link>
      </div>
    </section>
  )
}
