"use client"

import {
  ArrowLeftRight,
  Ban,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShoppingCart,
  SkipForward,
  Sparkles,
  XCircle,
} from "lucide-react"
import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { ApprovalRequestStatus, ApprovalRequestType, ApprovalStepStatus } from "../types"

const STATUS_CLASSES: Record<ApprovalRequestStatus, string> = {
  pending:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:border-amber-400/30 dark:text-amber-300",
  in_progress:
    "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:border-blue-400/30 dark:text-blue-300",
  approved:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
}

const STEP_STATUS_CLASSES: Record<ApprovalStepStatus, string> = {
  pending:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:border-amber-400/30 dark:text-amber-300",
  approved:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
  skipped: "border-border bg-muted text-muted-foreground",
}

export function ApprovalStatusBadge({
  status,
  className,
}: {
  status: ApprovalRequestStatus
  className?: string
}) {
  const t = useTranslations("approvals.statuses")
  const Icon =
    status === "approved"
      ? CheckCircle2
      : status === "rejected"
        ? XCircle
        : status === "cancelled"
          ? Ban
          : status === "in_progress"
            ? Sparkles
            : Clock

  return (
    <Badge
      variant="outline"
      data-testid={`approval-status-badge-${status}`}
      className={cn("gap-1 font-medium whitespace-nowrap", STATUS_CLASSES[status], className)}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{t(status)}</span>
    </Badge>
  )
}

export function ApprovalStepStatusBadge({
  status,
  className,
}: {
  status: ApprovalStepStatus
  className?: string
}) {
  const t = useTranslations("approvals.stepStatuses")
  const Icon =
    status === "approved"
      ? CheckCircle2
      : status === "rejected"
        ? XCircle
        : status === "skipped"
          ? SkipForward
          : Clock

  return (
    <Badge
      variant="outline"
      data-testid={`approval-step-status-badge-${status}`}
      className={cn("gap-1 font-medium whitespace-nowrap", STEP_STATUS_CLASSES[status], className)}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{t(status)}</span>
    </Badge>
  )
}

export function ApprovalTypeBadge({
  type,
  className,
}: {
  type: ApprovalRequestType
  className?: string
}) {
  const t = useTranslations("approvals.types")
  const Icon =
    type === "asset_assignment"
      ? PackageCheck
      : type === "asset_return"
        ? ArrowLeftRight
        : type === "leave"
          ? CalendarClock
          : type === "promotion"
            ? Briefcase
            : ShoppingCart

  return (
    <Badge
      variant="secondary"
      data-testid={`approval-type-badge-${type}`}
      className={cn("gap-1 font-medium whitespace-nowrap", className)}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{t(type)}</span>
    </Badge>
  )
}
