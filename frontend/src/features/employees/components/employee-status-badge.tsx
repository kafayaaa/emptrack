"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"
import { cn } from "cn"
import type { EmployeeStatus } from "../types"

export const EMPLOYEE_STATUS_CONFIG: Record<
  EmployeeStatus,
  { label: string; variant: "success" | "warning" | "destructive" }
> = {
  active: {
    label: "Active",
    variant: "success",
  },
  on_leave: {
    label: "On Leave",
    variant: "warning",
  },
  inactive: {
    label: "Inactive",
    variant: "destructive",
  },
}

export interface EmployeeStatusBadgeProps {
  status: EmployeeStatus | string
  className?: string
}

function BaseEmployeeStatusBadge({ status, className }: EmployeeStatusBadgeProps) {
  const t = useTranslations("employees.status")
  const isKnown = status in EMPLOYEE_STATUS_CONFIG
  const variant = isKnown
    ? EMPLOYEE_STATUS_CONFIG[status as EmployeeStatus].variant
    : ("outline" as const)
  const label = isKnown ? t(status as EmployeeStatus) : status

  return (
    <Badge variant={variant} className={cn("capitalize", className)}>
      {label}
    </Badge>
  )
}

export const EmployeeStatusBadge = React.memo(BaseEmployeeStatusBadge)
