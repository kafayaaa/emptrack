"use client"

import * as React from "react"
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { formatTitle, toSingular } from "@/lib/string"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname } from "next/navigation"

const SEGMENT_KEYS = new Set([
  "dashboard",
  "employees",
  "assets",
  "approvals",
  "chains",
  "departments",
  "positions",
  "projects",
  "users",
  "profile",
  "notifications",
  "benchmark",
])

const ENTITY_KEYS = new Set([
  "employees",
  "assets",
  "approvals",
  "departments",
  "positions",
  "projects",
  "users",
])

export default function BreadcrumbLists() {
  const pathname = usePathname()
  const t = useTranslations("nav.breadcrumbs")
  const segments = pathname.split("/").filter(Boolean)

  if (segments.length === 0 || segments[0] === "dashboard") {
    return null
  }

  return (
    <>
      {segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join("/")}`
        const isLast = index === segments.length - 1

        const isId = /^[0-9]+$/.test(segment) || /^[0-9a-fA-F-]{16,}$/.test(segment)
        const prevSegment = segments[index - 1]

        let label: string
        if (isId && prevSegment) {
          const entity = ENTITY_KEYS.has(prevSegment)
            ? t(
                `entities.${prevSegment as "employees" | "assets" | "approvals" | "departments" | "positions" | "projects" | "users"}`,
              )
            : formatTitle(toSingular(prevSegment))
          label = t("detailPrefix", { entity })
        } else if (SEGMENT_KEYS.has(segment)) {
          label = t(
            `segments.${segment as "dashboard" | "employees" | "assets" | "approvals" | "chains" | "departments" | "positions" | "projects" | "users" | "profile" | "notifications" | "benchmark"}`,
          )
        } else {
          label = formatTitle(segment)
        }

        return (
          <React.Fragment key={href}>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              {isLast ? (
                <BreadcrumbPage>{label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink render={<Link href={href} />}>{label}</BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </React.Fragment>
        )
      })}
    </>
  )
}
