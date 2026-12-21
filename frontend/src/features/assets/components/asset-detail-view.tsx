"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import {
  ArrowLeft,
  Box,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  DollarSign,
  Laptop,
  Mail,
  Monitor,
  Pencil,
  RotateCcw,
  Smartphone,
  Tag,
  User,
  UserCheck,
  Wrench,
} from "lucide-react"
import dynamic from "next/dynamic"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useFormatters } from "@/i18n"
import { AssetStatusBadge } from "./asset-status-badge"
import { AssetAssignmentHistory } from "./asset-assignment-history"
import type { Asset, AssetCategory } from "../types"
import { usePrefetchEmployee } from "@/features/employees/hooks"
import { Can, PERMISSIONS, useAuth } from "@/features/auth"

const AssetEditDialog = dynamic(() => import("./asset-edit-dialog").then((m) => m.AssetEditDialog))

const AssetDeleteDialog = dynamic(() =>
  import("./asset-delete-dialog").then((m) => m.AssetDeleteDialog),
)

const AssetAssignDialog = dynamic(() =>
  import("./asset-assign-dialog").then((m) => m.AssetAssignDialog),
)

const AssetReturnDialog = dynamic(() =>
  import("./asset-return-dialog").then((m) => m.AssetReturnDialog),
)

const ApprovalRequestDialog = dynamic(() =>
  import("@/features/approvals/components/approval-request-dialog").then(
    (m) => m.ApprovalRequestDialog,
  ),
)

export interface AssetDetailViewProps {
  asset: Asset
}

function getCategoryIcon(category: AssetCategory) {
  switch (category) {
    case "Laptop":
      return <Laptop className="size-6 text-primary sm:size-7" aria-hidden="true" />
    case "Monitor":
      return <Monitor className="size-6 text-primary sm:size-7" aria-hidden="true" />
    case "Mobile Device":
      return <Smartphone className="size-6 text-primary sm:size-7" aria-hidden="true" />
    default:
      return <Box className="size-6 text-primary sm:size-7" aria-hidden="true" />
  }
}

function getInitials(name?: string | null): string {
  if (!name) return "EM"
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "EM"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function AssetDetailView({ asset }: AssetDetailViewProps) {
  const t = useTranslations("assets.detail")
  const tAssets = useTranslations("assets")
  const tCommon = useTranslations("common")
  const { formatDate, formatCurrency } = useFormatters()
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const { prefetchEmployee } = usePrefetchEmployee()
  const [isAssignOpen, setIsAssignOpen] = React.useState(false)
  const [isReturnOpen, setIsReturnOpen] = React.useState(false)
  const assigned = asset.assignedTo
  const assignedId = asset.assignedToId
  const canLinkAssignedEmployee =
    Boolean(assignedId) && (!isEmployeeSelfScoped || user.employeeId === assignedId)
  const isAvailable = asset.status === "available"
  const isAssigned = asset.status === "assigned"
  const canAssignAsset = isAvailable && hasPermission(PERMISSIONS.assetsAssign)
  const canReturnAsset = isAssigned && hasPermission(PERMISSIONS.assetsReturn)
  const canCreateApproval = hasPermission(PERMISSIONS.approvalsCreate)
  const canManageApprovals = hasPermission(PERMISSIONS.approvalsManage)
  const canRequestAssignment = isAvailable && canCreateApproval
  const canRequestReturn =
    isAssigned && canCreateApproval && (user.employeeId === assignedId || canManageApprovals)

  const unavailableStatusLabel =
    asset.status === "maintenance"
      ? tAssets("status.maintenance")
      : asset.status === "retired"
        ? tAssets("status.retired")
        : asset.status

  return (
    <div data-testid="asset-detail-view" className="flex flex-col gap-6">
      <nav aria-label={tCommon("backNav")}>
        <Link
          href="/assets"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-2 text-muted-foreground transition-colors hover:text-foreground",
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{isEmployeeSelfScoped ? t("backToMyAssets") : t("backToAssets")}</span>
        </Link>
      </nav>

      <header className="rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary sm:size-16">
              {getCategoryIcon(asset.category)}
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {asset.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-mono font-semibold text-foreground">{asset.assetTag}</span>
                <span>•</span>
                <Badge variant="outline" className="font-normal">
                  {asset.category}
                </Badge>
                <span>•</span>
                <AssetStatusBadge status={asset.status} />
              </div>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {canRequestAssignment && (
              <ApprovalRequestDialog
                defaultRequestType="asset_assignment"
                lockedRequestType
                defaultTargetAsset={{
                  id: asset.id,
                  name: asset.name,
                  assetTag: asset.assetTag,
                  category: asset.category,
                }}
                title={t("requestAssignmentTitle")}
                description={t("requestAssignmentDesc", {
                  name: asset.name,
                  tag: asset.assetTag,
                })}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 text-xs sm:w-auto"
                    data-testid="asset-request-assignment-button"
                  >
                    <ClipboardPlus className="size-3.5" aria-hidden="true" />
                    <span>{t("requestAssignment")}</span>
                  </Button>
                }
              />
            )}
            {canRequestReturn && (
              <ApprovalRequestDialog
                defaultRequestType="asset_return"
                lockedRequestType
                defaultTargetAsset={{
                  id: asset.id,
                  name: asset.name,
                  assetTag: asset.assetTag,
                  category: asset.category,
                }}
                defaultRequesterEmployee={
                  assigned && assignedId
                    ? {
                        id: assignedId,
                        fullName: assigned.fullName,
                        employeeNumber: assigned.employeeNumber,
                        department: assigned.department,
                      }
                    : undefined
                }
                title={t("requestReturnTitle")}
                description={t("requestReturnDesc", { name: asset.name, tag: asset.assetTag })}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 text-xs sm:w-auto"
                    data-testid="asset-request-return-button"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>{t("requestReturn")}</span>
                  </Button>
                }
              />
            )}
            <Can permission={PERMISSIONS.assetsUpdate}>
              <AssetEditDialog
                asset={asset}
                onRequestAssign={canAssignAsset ? () => setIsAssignOpen(true) : undefined}
                onRequestReturn={canReturnAsset ? () => setIsReturnOpen(true) : undefined}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5 text-xs sm:w-auto"
                    data-testid="asset-detail-edit-button"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    <span>{tAssets("form.editTrigger")}</span>
                  </Button>
                }
              />
            </Can>
            <Can permission={PERMISSIONS.assetsDelete}>
              <AssetDeleteDialog asset={asset} redirectToIndex={true} />
            </Can>
          </div>
        </div>
      </header>

      <Tabs defaultValue="specifications" className="flex flex-col gap-4">
        <TabsList className="grid h-auto min-h-10 w-full grid-cols-3 gap-1 rounded-lg bg-muted p-1 sm:inline-flex sm:h-10 sm:w-auto sm:flex-wrap">
          <TabsTrigger
            value="specifications"
            className="h-full gap-1.5 px-1.5 py-1.5 text-xs sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Tag className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span className="truncate">{t("tabs.specifications")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="assignment"
            className="h-full gap-1.5 px-1.5 py-1.5 text-xs sm:gap-2 sm:px-3 sm:text-sm"
          >
            <User className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span className="truncate">{t("tabs.assignment")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="lifecycle"
            className="h-full gap-1.5 px-1.5 py-1.5 text-xs sm:gap-2 sm:px-3 sm:text-sm"
          >
            <RotateCcw className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span className="truncate">{t("tabs.lifecycle")}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="specifications" keepMounted className="mt-0">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
              <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
                <Laptop className="size-4 text-primary" aria-hidden="true" />
                <div>
                  <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                    {t("hardwareTitle")}
                  </CardTitle>
                  <CardDescription className="text-xs">{t("hardwareDesc")}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("assetTag")}</dt>
                    <dd className="font-mono font-semibold text-foreground">{asset.assetTag}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("category")}</dt>
                    <dd className="text-right font-medium text-foreground">{asset.category}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("model")}</dt>
                    <dd className="text-right font-medium text-foreground">{asset.model}</dd>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("serialNumber")}</dt>
                    <dd className="text-right font-mono text-sm font-medium break-all text-foreground">
                      {asset.serialNumber}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
              <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
                <DollarSign className="size-4 text-primary" aria-hidden="true" />
                <div>
                  <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                    {t("procurementTitle")}
                  </CardTitle>
                  <CardDescription className="text-xs">{t("procurementDesc")}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("purchaseDate")}</dt>
                    <dd className="flex items-center gap-1 font-medium text-foreground">
                      <Calendar className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      <time dateTime={asset.purchaseDate}>{formatDate(asset.purchaseDate)}</time>
                    </dd>
                  </div>
                  {!isEmployeeSelfScoped && asset.purchaseCost !== undefined && (
                    <div
                      data-testid="asset-detail-purchase-cost"
                      className="flex items-start justify-between gap-2"
                    >
                      <dt className="shrink-0 text-muted-foreground">{t("purchaseCost")}</dt>
                      <dd className="font-mono font-semibold text-foreground">
                        {formatCurrency(asset.purchaseCost)}
                      </dd>
                    </div>
                  )}
                  {!isEmployeeSelfScoped && (
                    <div className="flex flex-col gap-1 border-t pt-2">
                      <dt className="text-muted-foreground">{t("notes")}</dt>
                      <dd className="text-xs text-foreground/90 italic">
                        {asset.notes || t("noNotes")}
                      </dd>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="assignment" keepMounted className="mt-0">
          <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
            <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
              <UserCheck className="size-4 text-primary" aria-hidden="true" />
              <div>
                <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                  {t("assignmentTitle")}
                </CardTitle>
                <CardDescription className="text-xs">{t("assignmentDesc")}</CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {assignedId ? (
                <div
                  data-testid="asset-assigned-info"
                  className="flex flex-col gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Avatar size="lg" className="size-12">
                      <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                        {getInitials(assigned?.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col gap-0.5">
                      {canLinkAssignedEmployee && assignedId ? (
                        <Link
                          href={`/employees/${assignedId}`}
                          onMouseEnter={() => prefetchEmployee(assignedId)}
                          onFocus={() => prefetchEmployee(assignedId)}
                          className="text-base font-semibold text-foreground transition-colors hover:text-primary hover:underline"
                          data-testid="asset-assigned-employee-link"
                        >
                          {assigned?.fullName ?? tAssets("viewEmployee")}
                        </Link>
                      ) : (
                        <span className="text-base font-semibold text-foreground">
                          {assigned?.fullName ?? tAssets("viewEmployee")}
                        </span>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {assigned?.employeeNumber && (
                          <span className="font-mono font-medium">{assigned.employeeNumber}</span>
                        )}
                        {assigned?.department && (
                          <>
                            <span>•</span>
                            <span>{assigned.department}</span>
                          </>
                        )}
                      </div>
                      {assigned?.email && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Mail className="size-3 text-muted-foreground/70" />
                          <span>{assigned.email}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canLinkAssignedEmployee && assignedId && (
                      <Link
                        href={`/employees/${assignedId}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "w-full text-xs sm:w-auto",
                        )}
                      >
                        {isEmployeeSelfScoped ? t("openMyData") : t("openEmployeeProfile")}
                      </Link>
                    )}
                    {isAssigned && (
                      <Can permission={PERMISSIONS.assetsReturn}>
                        <AssetReturnDialog
                          asset={asset}
                          open={isReturnOpen}
                          onOpenChange={setIsReturnOpen}
                        />
                      </Can>
                    )}
                  </div>
                </div>
              ) : isAssigned ? (
                <div
                  data-testid="asset-assigned-info"
                  className="flex flex-col items-center justify-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-6 text-center"
                >
                  <p className="text-sm font-medium text-foreground">{t("assignedStatusNotice")}</p>
                  <Can permission={PERMISSIONS.assetsReturn}>
                    <AssetReturnDialog
                      asset={asset}
                      open={isReturnOpen}
                      onOpenChange={setIsReturnOpen}
                    />
                  </Can>
                </div>
              ) : (
                <div
                  data-testid="asset-unassigned-info"
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 p-8 text-center"
                >
                  <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Box className="size-5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm font-medium text-foreground">
                      {isAvailable
                        ? t("unassignedAvailableTitle")
                        : t("unassignedUnavailableTitle", { status: unavailableStatusLabel })}
                    </p>
                    <p className="max-w-md text-xs text-muted-foreground">
                      {isAvailable ? t("unassignedAvailableDesc") : t("unassignedUnavailableDesc")}
                    </p>
                  </div>
                  {isAvailable && (
                    <Can permission={PERMISSIONS.assetsAssign}>
                      <div className="mt-3">
                        <AssetAssignDialog
                          asset={asset}
                          open={isAssignOpen}
                          onOpenChange={setIsAssignOpen}
                        />
                      </div>
                    </Can>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lifecycle" keepMounted className="mt-0 space-y-4">
          <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
            <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
              <RotateCcw className="size-4 text-primary" aria-hidden="true" />
              <div>
                <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                  {t("lifecycleTitle")}
                </CardTitle>
                <CardDescription className="text-xs">{t("lifecycleDesc")}</CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">{t("activeStatus")}</span>
                    <AssetStatusBadge status={asset.status} />
                    <span className="mt-1 text-muted-foreground">
                      {asset.status === "available" && t("statusDescAvailable")}
                      {asset.status === "assigned" && t("statusDescAssigned")}
                      {asset.status === "maintenance" && t("statusDescMaintenance")}
                      {asset.status === "retired" && t("statusDescRetired")}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <Wrench className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="font-medium text-foreground">{t("systemAudit")}</span>
                    <span className="font-mono text-muted-foreground">
                      {t("recordId", { id: asset.id })}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {t("tagLabel", { tag: asset.assetTag })}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <AssetAssignmentHistory assetId={asset.id} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
