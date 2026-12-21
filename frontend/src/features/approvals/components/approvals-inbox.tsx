"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { parseAsInteger, parseAsString, useQueryState } from "nuqs"
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Inbox,
  RefreshCw,
  RotateCcw,
  Settings2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataTableSelectFilter } from "@/components/shared/data-table"
import { Can, PERMISSIONS, useAuth } from "@/features/auth"
import { useFormatters } from "@/i18n"
import { useApprovalCounts, useApprovals } from "../hooks"
import {
  APPROVAL_REQUEST_STATUSES,
  APPROVAL_REQUEST_TYPES,
  APPROVAL_TABS,
} from "../schema/approval.schema"
import type {
  ApprovalRequest,
  ApprovalRequestStatus,
  ApprovalRequestType,
  ApprovalTab,
} from "../types"
import { ApprovalRequestDialog } from "./approval-request-dialog"
import { ApprovalStatusBadge, ApprovalTypeBadge } from "./approval-status-badge"

export function ApprovalsInbox() {
  const t = useTranslations("approvals")
  const tCommon = useTranslations("common")
  const { formatDate, formatNumber } = useFormatters()
  const { hasPermission } = useAuth()
  const canApprove = hasPermission(PERMISSIONS.approvalsApprove)
  const canManage = hasPermission(PERMISSIONS.approvalsManage)

  const defaultTab: ApprovalTab = canApprove ? "pending-my-approval" : "my-requests"

  const [tabParam, setTabParam] = useQueryState("tab", parseAsString.withDefault(defaultTab))
  const [requestTypeParam, setRequestTypeParam] = useQueryState(
    "requestType",
    parseAsString.withDefault(""),
  )
  const [statusParam, setStatusParam] = useQueryState("status", parseAsString.withDefault(""))
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1))

  const activeTab: ApprovalTab = React.useMemo(() => {
    const isValid = (APPROVAL_TABS as readonly string[]).includes(tabParam)
    if (!isValid) return defaultTab
    if (tabParam === "all" && !canManage) return defaultTab
    if (tabParam === "pending-my-approval" && !canApprove) return "my-requests"
    return tabParam as ApprovalTab
  }, [canApprove, canManage, defaultTab, tabParam])

  const requestType = (APPROVAL_REQUEST_TYPES as readonly string[]).includes(requestTypeParam)
    ? (requestTypeParam as ApprovalRequestType)
    : undefined

  const status = (APPROVAL_REQUEST_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as ApprovalRequestStatus)
    : undefined

  const requestTypeFilterOptions = React.useMemo(
    () =>
      APPROVAL_REQUEST_TYPES.map((value) => ({
        value,
        label: t(`types.${value}`),
      })),
    [t],
  )

  const statusFilterOptions = React.useMemo(
    () =>
      APPROVAL_REQUEST_STATUSES.map((value) => ({
        value,
        label: t(`statuses.${value}`),
      })),
    [t],
  )

  const getRequestSummary = React.useCallback(
    (item: ApprovalRequest): string => {
      const target = item.payloadSnapshot?.target
      if (target?.assetTag || target?.name) {
        return [target.assetTag, target.name].filter(Boolean).join(" — ")
      }

      const details = item.payloadSnapshot?.details
      if (details && typeof details === "object") {
        if (typeof details.itemName === "string" && details.itemName.trim()) {
          const qty = details.quantity
            ? ` ${t("table.unitSuffix", { qty: String(details.quantity) })}`
            : ""
          return `${details.itemName}${qty}`
        }
        if (typeof details.proposedPosition === "string" && details.proposedPosition.trim()) {
          return t("table.proposalPrefix", { position: details.proposedPosition })
        }
        if (typeof details.startDate === "string" || typeof details.endDate === "string") {
          return [details.startDate, details.endDate]
            .filter(Boolean)
            .join(t("table.dateRangeSeparator"))
        }
        if (typeof details.reason === "string" && details.reason.trim()) {
          return details.reason
        }
      }

      return item.targetId ? t("table.targetFallback", { id: item.targetId }) : "—"
    },
    [t],
  )

  const { data: counts } = useApprovalCounts()

  const { data, isLoading, isFetching, isError, error, refetch } = useApprovals({
    tab: activeTab,
    requestType,
    status,
    page: Math.max(page, 1),
    pageSize: 15,
  })

  const items = data?.data ?? []
  const meta = data?.meta
  const hasFilters = Boolean(requestType || status)

  const handleTabChange = (nextTab: string) => {
    void setTabParam(nextTab)
    void setPage(1)
  }

  const handleResetFilters = () => {
    void setRequestTypeParam("")
    void setStatusParam("")
    void setPage(1)
  }

  return (
    <div className="flex flex-col gap-4" data-testid="approvals-inbox">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Can permission={PERMISSIONS.approvalsManage}>
            <Link
              href="/approvals/chains"
              data-testid="open-approval-chains-link"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Settings2 className="size-4" aria-hidden="true" />
              <span>{t("chainsLink")}</span>
            </Link>
          </Can>
          <Can permission={PERMISSIONS.approvalsCreate}>
            <ApprovalRequestDialog />
          </Can>
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="flex h-auto w-full flex-wrap gap-1 p-1 sm:w-auto">
            {canApprove && (
              <TabsTrigger
                value="pending-my-approval"
                className="gap-1.5 px-3 py-1.5 text-xs sm:text-sm"
                data-testid="approvals-tab-pending-my-approval"
              >
                <span>{t("tabs.pendingMyApproval")}</span>
                {typeof counts?.pendingMyApproval === "number" && (
                  <Badge
                    variant={counts.pendingMyApproval > 0 ? "default" : "secondary"}
                    className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums"
                  >
                    {counts.pendingMyApproval}
                  </Badge>
                )}
              </TabsTrigger>
            )}

            <TabsTrigger
              value="my-requests"
              className="gap-1.5 px-3 py-1.5 text-xs sm:text-sm"
              data-testid="approvals-tab-my-requests"
            >
              <span>{t("tabs.myRequests")}</span>
              {typeof counts?.myRequestsPending === "number" && counts.myRequestsPending > 0 && (
                <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums">
                  {counts.myRequestsPending}
                </Badge>
              )}
            </TabsTrigger>

            {canManage && (
              <TabsTrigger
                value="all"
                className="gap-1.5 px-3 py-1.5 text-xs sm:text-sm"
                data-testid="approvals-tab-all"
              >
                <span>{t("tabs.all")}</span>
                {typeof counts?.allPending === "number" && (
                  <Badge
                    variant="secondary"
                    className="h-5 min-w-5 px-1.5 text-[11px] tabular-nums"
                  >
                    {counts.allPending}
                  </Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <DataTableSelectFilter
            title={t("filters.type")}
            options={requestTypeFilterOptions}
            value={requestType ?? ""}
            allLabel={t("filters.allTypes")}
            ariaLabel={t("filters.typeAria")}
            onValueChange={(value) => {
              void setRequestTypeParam(value)
              void setPage(1)
            }}
          />
          <DataTableSelectFilter
            title={t("filters.status")}
            options={statusFilterOptions}
            value={status ?? ""}
            allLabel={t("filters.allStatuses")}
            ariaLabel={t("filters.statusAria")}
            onValueChange={(value) => {
              void setStatusParam(value)
              void setPage(1)
            }}
          />
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="gap-1 text-xs"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>{tCommon("reset")}</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="gap-1 text-xs"
            aria-label={t("filters.refreshAria")}
          >
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{tCommon("refresh")}</span>
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden py-0 shadow-2xs">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-4" data-testid="approvals-loading-skeleton">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center justify-between gap-4">
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-5 w-48 flex-1" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-8 w-20" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div
              role="alert"
              data-testid="approvals-error-state"
              className="flex flex-col items-center justify-center gap-3 p-10 text-center"
            >
              <p className="text-sm font-medium text-destructive">
                {error?.message || t("error.loadFailed")}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="gap-1.5"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>{tCommon("retry")}</span>
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div
              data-testid="approvals-empty-state"
              className="flex flex-col items-center justify-center gap-2 p-12 text-center"
            >
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {activeTab === "pending-my-approval"
                  ? t("empty.pendingTitle")
                  : hasFilters
                    ? t("empty.filteredTitle")
                    : t("empty.defaultTitle")}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {activeTab === "pending-my-approval"
                  ? t("empty.pendingDesc")
                  : hasFilters
                    ? t("empty.filteredDesc")
                    : t("empty.defaultDesc")}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">{t("table.id")}</TableHead>
                    <TableHead>{t("table.typeSummary")}</TableHead>
                    <TableHead>{t("table.requester")}</TableHead>
                    <TableHead className="w-32">{t("table.progress")}</TableHead>
                    <TableHead className="w-32">{t("table.status")}</TableHead>
                    <TableHead className="w-32">{t("table.submitted")}</TableHead>
                    <TableHead className="w-24 text-right">{t("table.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const totalSteps = item.steps?.length ?? 0
                    const submittedOnBehalf = Boolean(item.payloadSnapshot?.submittedOnBehalf)
                    return (
                      <TableRow key={item.id} data-testid={`approval-row-${item.id}`}>
                        <TableCell className="font-mono text-xs font-semibold text-foreground">
                          #{item.id}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ApprovalTypeBadge type={item.requestType} />
                              {submittedOnBehalf && (
                                <Badge variant="outline" className="text-[10px] font-normal">
                                  {t("table.onBehalf")}
                                </Badge>
                              )}
                            </div>
                            <span className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                              {getRequestSummary(item)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-foreground">
                              {item.requester?.fullName ??
                                item.payloadSnapshot?.requester?.fullName ??
                                t("table.employeeFallback", { id: item.requesterEmployeeId })}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {item.requester?.department ??
                                item.payloadSnapshot?.requester?.department ??
                                ""}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <GitBranch className="size-3.5 text-muted-foreground" />
                            {totalSteps > 0
                              ? t("table.stepProgressTotal", {
                                  current: item.currentStepOrder,
                                  total: totalSteps,
                                })
                              : t("table.stepProgress", { current: item.currentStepOrder })}
                          </span>
                        </TableCell>
                        <TableCell>
                          <ApprovalStatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.submittedAt ? formatDate(item.submittedAt) : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/approvals/${item.id}`}
                            data-testid={`approval-detail-link-${item.id}`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "xs" }),
                              "gap-1",
                            )}
                          >
                            <span>{tCommon("detail")}</span>
                            <ArrowRight className="size-3" aria-hidden="true" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {t("pagination", {
              page: formatNumber(meta.page),
              totalPages: formatNumber(meta.totalPages),
              total: formatNumber(meta.total),
            })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page <= 1 || isFetching}
              onClick={() => void setPage(meta.page - 1)}
              className="gap-1"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span>{tCommon("previous")}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={meta.page >= meta.totalPages || isFetching}
              onClick={() => void setPage(meta.page + 1)}
              className="gap-1"
            >
              <span>{tCommon("next")}</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
