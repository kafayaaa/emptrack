import * as React from "react"
import Link from "next/link"
import { LucideIcon, ArrowUpRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "cn"

export interface DashboardStatCardProps {
  title: string
  value: string | number
  description?: string
  icon: LucideIcon
  iconColorClass?: string
  iconBgClass?: string
  href?: string
  viewDetailLabel?: string
  badge?: React.ReactNode
  valueClassName?: string
  className?: string
  "data-testid"?: string
}

export function DashboardStatCard({
  title,
  value,
  description,
  icon: Icon,
  iconColorClass = "text-primary",
  iconBgClass = "bg-primary/10",
  href,
  viewDetailLabel = "Lihat detail",
  badge,
  valueClassName,
  className,
  "data-testid": testId,
}: DashboardStatCardProps) {
  const content = (
    <Card
      data-testid={testId}
      className={cn(
        "relative overflow-hidden transition-all duration-200 hover:shadow-md motion-reduce:transition-none",
        !href && "group",
        href &&
          "cursor-pointer group-hover:border-primary/50 group-focus-visible:border-primary/50",
        className,
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{title}</p>
            <div className="flex flex-wrap items-baseline gap-2">
              <span
                className={cn(
                  "text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl",
                  valueClassName,
                )}
              >
                {value}
              </span>
              {badge}
            </div>
            {description && (
              <p className="pt-0.5 text-xs text-muted-foreground/80">{description}</p>
            )}
          </div>
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none",
              iconBgClass,
              iconColorClass,
            )}
          >
            <Icon className="size-5.5" aria-hidden="true" />
          </div>
        </div>

        {href && (
          <div className="mt-3.5 flex items-center gap-1 text-[11px] font-medium text-primary opacity-100 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
            <span>{viewDetailLabel}</span>
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </div>
        )}
      </CardContent>
    </Card>
  )

  if (href) {
    return (
      <Link
        href={href}
        className="group block rounded-xl no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {content}
      </Link>
    )
  }

  return content
}
