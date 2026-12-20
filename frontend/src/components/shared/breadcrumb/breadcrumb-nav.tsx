"use client"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
} from "@/components/ui/breadcrumb"
import { Home } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import BreadcrumbLists from "./breadcrumb-lists"

export default function BreadcrumbNav() {
  const t = useTranslations("nav.breadcrumbs")
  const tNav = useTranslations("nav.items")

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem className="hidden md:block">
          <BreadcrumbLink render={<Link href="/dashboard" aria-label={t("homeAria")} />}>
            <Home className="size-4" aria-hidden="true" />
            <span className="sr-only">{tNav("dashboard")}</span>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbLists />
      </BreadcrumbList>
    </Breadcrumb>
  )
}
