"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  Loader2,
  Search,
  SkipForward,
  UserCheck,
  UserCog,
  X,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import type { Employee } from "@/features/employees/types"
import { useDebounce } from "@/hooks/use-debounce"
import { useFormatters } from "@/i18n"
import { ApiError } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { useApprovalAction, useCancelApproval, useReassignApproval } from "../hooks"
import { approvalActionSchema, reassignApprovalSchema } from "../schema/approval.schema"
import type { ApprovalRequest, ApprovalStep } from "../types"
import {
  ApprovalStatusBadge,
  ApprovalStepStatusBadge,
  ApprovalTypeBadge,
} from "./approval-status-badge"

const DETAIL_KEYS = new Set([
  "leaveType",
  "startDate",
  "endDate",
  "proposedPosition",
  "effectiveDate",
  "itemName",
  "quantity",
  "estimatedCost",
  "category",
  "reason",
  "notes",
  "urgency",
])

const LEAVE_TYPE_KEYS = new Set(["annual", "sick", "unpaid", "emergency", "other"])

function extractFirstServerError(error: unknown, field: string): string | null {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") return null
  const envelope = error.data as { error?: { details?: Record<string, unknown> } }
  const val = envelope.error?.details?.[field]
  if (typeof val === "string" && val.trim()) return val.trim()
  if (Array.isArray(val) && typeof val[0] === "string" && val[0].trim()) return val[0].trim()
  return null
}

export interface ApprovalDetailViewProps {
  approval: ApprovalRequest
}

export function ApprovalDetailView({ approval }: ApprovalDetailViewProps) {
  const t = useTranslations("approvals.detail")
  const tKeys = useTranslations("approvals.detailKeys")
  const tLeave = useTranslations("approvals.leaveTypes")
  const tLevels = useTranslations("common.levels")
  const tCommon = useTranslations("common")
  const tVal = useTranslations("validation")
  const { formatDate, formatDateTime, formatCurrency } = useFormatters()

  const formatTimestamp = React.useCallback(
    (iso?: string | null) =>
      iso
        ? formatDateTime(iso, {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "—",
    [formatDateTime],
  )

  const formatDetailValue = React.useCallback(
    (key: string, value: unknown): string => {
      if (value === null || value === undefined || value === "") return "—"
      if (key === "leaveType" && typeof value === "string") {
        return LEAVE_TYPE_KEYS.has(value)
          ? tLeave(value as "annual" | "sick" | "unpaid" | "emergency" | "other")
          : value
      }
      if (key === "estimatedCost" && typeof value === "number") {
        return formatCurrency(value)
      }
      if (
        (key === "startDate" || key === "endDate" || key === "effectiveDate") &&
        typeof value === "string"
      ) {
        return formatDate(value)
      }
      if (typeof value === "boolean") {
        return value ? tCommon("yes") : tCommon("no")
      }
      if (typeof value === "object") {
        return JSON.stringify(value)
      }
      return String(value)
    },
    [formatCurrency, formatDate, tCommon, tLeave],
  )

  const getLevelLabel = (level: number) => {
    if (level === 1 || level === 2 || level === 3 || level === 4) {
      return tLevels(String(level) as "1" | "2" | "3" | "4")
    }
    return tLevels("minFallback", { level })
  }

  const [comments, setComments] = React.useState("")
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [cancelReason, setCancelReason] = React.useState("")
  const [cancelOpen, setCancelOpen] = React.useState(false)

  const [reassignOpen, setReassignOpen] = React.useState(false)
  const [reassignSearch, setReassignSearch] = React.useState("")
  const debouncedReassignSearch = useDebounce(reassignSearch.trim(), 300)
  const [reassignEmployee, setReassignEmployee] = React.useState<Employee | null>(null)
  const [reassignStepOrder, setReassignStepOrder] = React.useState<string>(
    String(approval.currentStepOrder),
  )
  const [reassignReason, setReassignReason] = React.useState("")
  const [reassignError, setReassignError] = React.useState<string | null>(null)

  const { mutateAsync: submitAction, isPending: isActing } = useApprovalAction(approval.id, {
    suppressErrorToast: true,
  })
  const { mutateAsync: submitCancel, isPending: isCancelling } = useCancelApproval(approval.id, {
    suppressErrorToast: true,
  })
  const { mutateAsync: submitReassign, isPending: isReassigning } = useReassignApproval(
    approval.id,
    { suppressErrorToast: true },
  )

  const { data: reassignCandidatesData, isLoading: isLoadingCandidates } = useEmployees(
    {
      page: 1,
      pageSize: 20,
      status: "active",
      ...(debouncedReassignSearch ? { search: debouncedReassignSearch } : {}),
    },
    { enabled: reassignOpen && approval.canReassign },
  )

  const steps = React.useMemo(
    () => [...(approval.steps ?? [])].sort((a, b) => a.stepOrder - b.stepOrder),
    [approval.steps],
  )
  const pendingSteps = steps.filter((step) => step.status === "pending")
  const candidates = (reassignCandidatesData?.data ?? []).filter(
    (emp) => emp.id !== approval.requesterEmployeeId,
  )

  const snapshot = approval.payloadSnapshot
  const requesterSnap = snapshot?.requester
  const targetSnap = snapshot?.target
  const submittedBySnap = snapshot?.submittedBy
  const detailEntries = Object.entries(snapshot?.details ?? {}).filter(
    ([, value]) => value !== undefined && value !== null && value !== "",
  )

  const handleDecision = async (action: "approve" | "reject") => {
    if (isActing) return
    setActionError(null)

    if (action === "reject" && !comments.trim()) {
      setActionError(tVal("rejectCommentRequired"))
      return
    }

    const parsed = approvalActionSchema.safeParse({
      action,
      comments,
    })
    if (!parsed.success) {
      const msg = parsed.error.flatten().fieldErrors.comments?.[0] ?? t("actionCheckNotes")
      setActionError(msg)
      return
    }

    try {
      await submitAction(parsed.data)
      setComments("")
    } catch (error) {
      const msg =
        extractFirstServerError(error, "comments") ??
        (error instanceof Error ? error.message : t("actionFailedFallback"))
      setActionError(msg)
      toast.error(t("actionFailedTitle"), { description: msg })
    }
  }

  const handleCancel = async () => {
    if (isCancelling) return
    try {
      await submitCancel({ reason: cancelReason.trim() || null })
      setCancelReason("")
      setCancelOpen(false)
    } catch (error) {
      toast.error(t("cancelFailedTitle"), {
        description: error instanceof Error ? error.message : t("cancelFailedFallback"),
      })
    }
  }

  const handleReassignSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isReassigning) return
    setReassignError(null)

    if (!reassignEmployee) {
      setReassignError(t("reassignPickError"))
      return
    }

    const parsed = reassignApprovalSchema.safeParse({
      approverEmployeeId: reassignEmployee.id,
      stepOrder: reassignStepOrder ? Number(reassignStepOrder) : approval.currentStepOrder,
      reason: reassignReason,
    })

    if (!parsed.success) {
      const fieldErrs = parsed.error.flatten().fieldErrors
      setReassignError(
        fieldErrs.approverEmployeeId?.[0] ??
          fieldErrs.stepOrder?.[0] ??
          fieldErrs.reason?.[0] ??
          t("reassignInvalidError"),
      )
      return
    }

    try {
      await submitReassign(parsed.data)
      setReassignOpen(false)
      setReassignEmployee(null)
      setReassignSearch("")
      setReassignReason("")
    } catch (error) {
      const msg =
        extractFirstServerError(error, "approverEmployeeId") ??
        (error instanceof Error ? error.message : t("reassignFailedFallback"))
      setReassignError(msg)
      toast.error(t("reassignFailedTitle"), { description: msg })
    }
  }

  const hasAnyAction = approval.canAct || approval.canCancel || approval.canReassign

  return (
    <div className="flex flex-col gap-6" data-testid={`approval-detail-${approval.id}`}>
      <nav aria-label={tCommon("backNav")}>
        <Link
          href="/approvals"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-2 text-muted-foreground transition-colors hover:text-foreground",
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{t("back")}</span>
        </Link>
      </nav>

      <header className="rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {t("title", { id: approval.id })}
              </h1>
              <ApprovalTypeBadge type={approval.requestType} />
              <ApprovalStatusBadge status={approval.status} />
              {snapshot?.submittedOnBehalf && (
                <Badge variant="outline" className="text-xs font-normal">
                  {t("onBehalfBadge")}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>{t("submittedAt", { date: formatTimestamp(approval.submittedAt) })}</span>
              {approval.completedAt && (
                <>
                  <span>•</span>
                  <span>{t("completedAt", { date: formatTimestamp(approval.completedAt) })}</span>
                </>
              )}
              <span>•</span>
              <span>
                {t("activeStep")}{" "}
                <strong className="text-foreground">#{approval.currentStepOrder}</strong>
                {steps.length > 0 ? ` ${t("activeStepOf", { total: steps.length })}` : ""}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card className="p-4 shadow-2xs sm:p-5" data-testid="approval-payload-snapshot-card">
            <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
              <FileText className="size-4 text-primary" aria-hidden="true" />
              <div>
                <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                  {t("snapshotTitle")}
                </CardTitle>
                <CardDescription className="text-xs">{t("snapshotDesc")}</CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-0 pt-4 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                  <p className="text-xs font-medium text-muted-foreground">{t("requester")}</p>
                  <p className="mt-1 font-semibold text-foreground">
                    {requesterSnap?.fullName ?? approval.requester?.fullName ?? "—"}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {requesterSnap?.employeeNumber ?? approval.requester?.employeeNumber ?? ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[
                      requesterSnap?.position ?? approval.requester?.position,
                      requesterSnap?.department ?? approval.requester?.department,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                  {(requesterSnap?.email ?? approval.requester?.email) && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {requesterSnap?.email ?? approval.requester?.email}
                    </p>
                  )}
                </div>

                {submittedBySnap && (
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs font-medium text-muted-foreground">{t("submittedBy")}</p>
                    <p className="mt-1 font-semibold text-foreground">
                      {submittedBySnap.name ?? "—"}
                    </p>
                    {submittedBySnap.email && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {submittedBySnap.email}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {snapshot?.submittedOnBehalf
                        ? t("submittedOnBehalfDesc")
                        : t("submittedSelfDesc")}
                    </p>
                  </div>
                )}
              </div>

              {targetSnap && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {t("targetAsset")}
                      </p>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {targetSnap.name ?? "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono font-medium">{targetSnap.assetTag ?? "-"}</span>
                        {targetSnap.category ? ` • ${targetSnap.category}` : ""}
                        {targetSnap.model ? ` • ${targetSnap.model}` : ""}
                      </p>
                      {targetSnap.serialNumber && (
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          S/N: {targetSnap.serialNumber}
                        </p>
                      )}
                    </div>
                    {approval.targetId && (
                      <Link
                        href={`/assets/${approval.targetId}`}
                        className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                      >
                        {t("viewAsset")}
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {t("additionalDetails")}
                </p>
                {detailEntries.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">{t("noDetails")}</p>
                ) : (
                  <dl className="divide-y divide-border/60 rounded-lg border border-border/60">
                    {detailEntries.map(([key, value]) => (
                      <div
                        key={key}
                        className="flex flex-col justify-between gap-1 px-3 py-2 text-xs sm:flex-row sm:items-start sm:gap-4"
                      >
                        <dt className="shrink-0 font-medium text-muted-foreground">
                          {DETAIL_KEYS.has(key)
                            ? tKeys(
                                key as
                                  | "leaveType"
                                  | "startDate"
                                  | "endDate"
                                  | "proposedPosition"
                                  | "effectiveDate"
                                  | "itemName"
                                  | "quantity"
                                  | "estimatedCost"
                                  | "category"
                                  | "reason"
                                  | "notes"
                                  | "urgency",
                              )
                            : key}
                        </dt>
                        <dd className="text-left wrap-break-word whitespace-pre-wrap text-foreground sm:text-right">
                          {formatDetailValue(key, value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="p-4 shadow-2xs sm:p-5" data-testid="approval-steps-timeline">
            <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
              <GitBranch className="size-4 text-primary" aria-hidden="true" />
              <div>
                <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                  {t("timelineTitle")}
                </CardTitle>
                <CardDescription className="text-xs">{t("timelineDesc")}</CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0 pt-4">
              {steps.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("noSteps")}</p>
              ) : (
                <ol className="relative space-y-4">
                  {steps.map((step: ApprovalStep, index) => {
                    const isCurrent =
                      (approval.status === "pending" || approval.status === "in_progress") &&
                      step.stepOrder === approval.currentStepOrder &&
                      step.status === "pending"

                    const StepIcon =
                      step.status === "approved"
                        ? CheckCircle2
                        : step.status === "rejected"
                          ? XCircle
                          : step.status === "skipped"
                            ? SkipForward
                            : Clock

                    return (
                      <li
                        key={step.id}
                        data-testid={`approval-step-${step.stepOrder}`}
                        className="relative flex gap-3"
                      >
                        {index < steps.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="absolute top-8 bottom-[-1rem] left-3.5 w-px bg-border"
                          />
                        )}
                        <div
                          className={cn(
                            "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                            step.status === "approved" &&
                              "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                            step.status === "rejected" &&
                              "border-destructive/40 bg-destructive/15 text-destructive",
                            step.status === "skipped" &&
                              "border-border bg-muted text-muted-foreground",
                            step.status === "pending" &&
                              (isCurrent
                                ? "border-primary bg-primary/15 text-primary ring-4 ring-primary/10"
                                : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"),
                          )}
                        >
                          <StepIcon className="size-3.5" aria-hidden="true" />
                        </div>

                        <div
                          className={cn(
                            "flex-1 rounded-lg border p-3 text-xs",
                            isCurrent
                              ? "border-primary/40 bg-primary/5"
                              : "border-border/60 bg-card",
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-foreground">
                                {t("stepLabel", { order: step.stepOrder })}
                              </span>
                              {isCurrent && (
                                <Badge variant="default" className="text-[10px]">
                                  {t("activeNow")}
                                </Badge>
                              )}
                            </div>
                            <ApprovalStepStatusBadge status={step.status} />
                          </div>

                          <div className="mt-2 space-y-1 text-muted-foreground">
                            {step.approver ? (
                              <p>
                                {t("approver")}{" "}
                                <strong className="text-foreground">
                                  {step.approver.fullName}
                                </strong>{" "}
                                ({step.approver.position} • {step.approver.department})
                              </p>
                            ) : (
                              <p>
                                {t("approverCriteria")}{" "}
                                <strong className="text-foreground">
                                  {[
                                    step.requiredRole
                                      ? t("rolePrefix", { role: step.requiredRole })
                                      : null,
                                    step.requiredPositionLevel
                                      ? getLevelLabel(step.requiredPositionLevel)
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" & ") || t("asConfigured")}
                                </strong>
                              </p>
                            )}
                            {step.actedAt && (
                              <p>{t("actedAt", { date: formatTimestamp(step.actedAt) })}</p>
                            )}
                          </div>

                          {step.approverSnapshot && (
                            <div
                              data-testid={`approver-snapshot-${step.stepOrder}`}
                              className="mt-2.5 rounded-md border border-border/60 bg-muted/30 p-2.5"
                            >
                              <p className="text-[11px] font-medium text-muted-foreground">
                                {t("approverSnapshot")}
                              </p>
                              <p className="mt-0.5 font-semibold text-foreground">
                                {step.approverSnapshot.name ?? "—"}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {[
                                  step.approverSnapshot.position_title,
                                  step.approverSnapshot.department,
                                  step.approverSnapshot.level
                                    ? tLevels("fallback", { level: step.approverSnapshot.level })
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </p>
                              {step.approverSnapshot.email && (
                                <p className="text-[11px] text-muted-foreground">
                                  {step.approverSnapshot.email}
                                </p>
                              )}
                            </div>
                          )}

                          {step.comments && (
                            <div className="mt-2.5 rounded-md border border-border/60 bg-background p-2.5 text-foreground">
                              <p className="text-[11px] font-medium text-muted-foreground">
                                {t("notesLabel")}
                              </p>
                              <p className="mt-0.5 whitespace-pre-wrap">{step.comments}</p>
                            </div>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="p-4 shadow-2xs sm:p-5" data-testid="approval-actions-panel">
            <CardHeader className="border-b border-border/60 p-0 pb-3">
              <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                {t("actionsTitle")}
              </CardTitle>
              <CardDescription className="text-xs">{t("actionsDesc")}</CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 p-0 pt-4">
              {approval.canAct && (
                <div className="space-y-3" data-testid="approval-decision-form">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="approval-decision-comments" className="text-xs">
                        {t("decisionNotes")}{" "}
                        <span className="font-normal text-muted-foreground">
                          {t("requiredOnReject")}
                        </span>
                      </Label>
                      <span className="text-[11px] text-muted-foreground">
                        {comments.length}/1000
                      </span>
                    </div>
                    <Textarea
                      id="approval-decision-comments"
                      placeholder={t("decisionPlaceholder")}
                      value={comments}
                      onChange={(e) => {
                        setComments(e.target.value)
                        if (actionError) setActionError(null)
                      }}
                      maxLength={1000}
                      rows={4}
                      disabled={isActing}
                      data-testid="approval-action-comments"
                    />
                    {actionError && (
                      <p
                        role="alert"
                        data-testid="approval-action-error"
                        className="flex items-start gap-1.5 text-xs text-destructive"
                      >
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        <span>{actionError}</span>
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="default"
                      disabled={isActing}
                      aria-busy={isActing}
                      onClick={() => void handleDecision("approve")}
                      className="gap-1.5"
                      data-testid="approve-request-button"
                    >
                      {isActing ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                      )}
                      <span>{t("approve")}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isActing}
                      aria-busy={isActing}
                      onClick={() => void handleDecision("reject")}
                      className="gap-1.5"
                      data-testid="reject-request-button"
                    >
                      {isActing ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <XCircle className="size-4" aria-hidden="true" />
                      )}
                      <span>{t("reject")}</span>
                    </Button>
                  </div>
                </div>
              )}

              {approval.canReassign && (
                <Dialog
                  open={reassignOpen}
                  onOpenChange={(next) => {
                    if (isReassigning && !next) return
                    setReassignOpen(next)
                    if (next) {
                      setReassignStepOrder(String(approval.currentStepOrder))
                      setReassignError(null)
                    }
                  }}
                >
                  <DialogTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full gap-1.5"
                        data-testid="reassign-approval-button"
                      >
                        <UserCog className="size-4" aria-hidden="true" />
                        <span>{t("reassign")}</span>
                      </Button>
                    }
                  />
                  <DialogContent className="sm:max-w-md" data-testid="reassign-approval-dialog">
                    <DialogHeader>
                      <DialogTitle>{t("reassignTitle")}</DialogTitle>
                      <DialogDescription>{t("reassignDesc")}</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleReassignSubmit} className="space-y-4 pt-1">
                      {reassignError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                        >
                          {reassignError}
                        </div>
                      )}

                      {pendingSteps.length > 1 && (
                        <div className="space-y-1.5">
                          <Label htmlFor="reassign-step-order">{t("pendingStepLabel")}</Label>
                          <Select
                            value={reassignStepOrder}
                            onValueChange={(value) => {
                              if (value) setReassignStepOrder(value)
                            }}
                          >
                            <SelectTrigger id="reassign-step-order" className="w-full">
                              <SelectValue>
                                {t("stepLabel", { order: reassignStepOrder })}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {pendingSteps.map((step) => (
                                <SelectItem key={step.id} value={String(step.stepOrder)}>
                                  {t("stepLabel", { order: step.stepOrder })}
                                  {step.requiredRole ? ` (${step.requiredRole})` : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="reassign-search-input">
                          {t("newApprover")} <span className="text-destructive">*</span>
                        </Label>

                        {reassignEmployee && (
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">
                                {reassignEmployee.fullName}
                              </p>
                              <p className="truncate text-muted-foreground">
                                {reassignEmployee.position} • {reassignEmployee.department}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => setReassignEmployee(null)}
                              aria-label={t("clearApproverAria")}
                            >
                              <X className="size-3.5" />
                            </Button>
                          </div>
                        )}

                        <div className="relative">
                          <Search
                            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <Input
                            id="reassign-search-input"
                            placeholder={t("reassignSearchPlaceholder")}
                            value={reassignSearch}
                            onChange={(e) => setReassignSearch(e.target.value)}
                            className="pl-8"
                            disabled={isReassigning}
                          />
                        </div>

                        <div className="overflow-hidden rounded-lg border border-border bg-popover">
                          {isLoadingCandidates ? (
                            <div className="flex items-center justify-center gap-2 p-3 text-xs text-muted-foreground">
                              <Loader2 className="size-3.5 animate-spin" /> {t("reassignLoading")}
                            </div>
                          ) : candidates.length === 0 ? (
                            <p className="p-3 text-center text-xs text-muted-foreground">
                              {t("reassignNoCandidates")}
                            </p>
                          ) : (
                            <ul className="max-h-40 overflow-y-auto p-1">
                              {candidates.map((emp) => {
                                const isSelected = reassignEmployee?.id === emp.id
                                return (
                                  <li key={emp.id}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReassignEmployee(emp)
                                        setReassignError(null)
                                      }}
                                      className={cn(
                                        "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs hover:bg-muted",
                                        isSelected && "bg-primary/10 text-primary",
                                      )}
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate font-medium text-foreground">
                                          {emp.fullName}
                                        </p>
                                        <p className="truncate text-[11px] text-muted-foreground">
                                          {emp.position} • {emp.department}
                                        </p>
                                      </div>
                                      {isSelected && <Check className="size-4 shrink-0" />}
                                    </button>
                                  </li>
                                )
                              })}
                            </ul>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="reassign-reason">{t("reassignReasonLabel")}</Label>
                        <Textarea
                          id="reassign-reason"
                          placeholder={t("reassignReasonPlaceholder")}
                          value={reassignReason}
                          onChange={(e) => setReassignReason(e.target.value)}
                          rows={2}
                          maxLength={1000}
                          disabled={isReassigning}
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isReassigning}
                          onClick={() => setReassignOpen(false)}
                        >
                          {tCommon("cancel")}
                        </Button>
                        <Button type="submit" disabled={isReassigning} className="gap-1.5">
                          {isReassigning ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <UserCheck className="size-4" />
                          )}
                          <span>{t("reassignSubmit")}</span>
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              )}

              {approval.canCancel && (
                <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
                  <AlertDialogTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        data-testid="cancel-approval-button"
                      >
                        <Ban className="size-4" aria-hidden="true" />
                        <span>{t("cancelRequest")}</span>
                      </Button>
                    }
                  />
                  <AlertDialogContent data-testid="cancel-approval-dialog">
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("cancelTitle")}</AlertDialogTitle>
                      <AlertDialogDescription>{t("cancelDesc")}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-1.5">
                      <Label htmlFor="cancel-reason-input" className="text-xs">
                        {t("cancelReasonLabel")}
                      </Label>
                      <Textarea
                        id="cancel-reason-input"
                        placeholder={t("cancelReasonPlaceholder")}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        disabled={isCancelling}
                      />
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={isCancelling}>
                        {tCommon("cancel")}
                      </AlertDialogCancel>
                      <AlertDialogAction
                        disabled={isCancelling}
                        onClick={(event) => {
                          event.preventDefault()
                          void handleCancel()
                        }}
                        className="text-destructive-foreground bg-destructive hover:bg-destructive/90"
                        data-testid="confirm-cancel-approval-button"
                      >
                        {isCancelling ? tCommon("processing") : t("cancelRequest")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {!hasAnyAction && (
                <div
                  data-testid="approval-no-actions-notice"
                  className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground"
                >
                  {t("noActionsAvailable")}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
