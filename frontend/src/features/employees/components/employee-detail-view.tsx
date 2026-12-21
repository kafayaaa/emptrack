"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import {
  ArrowLeft,
  Award,
  Building2,
  Briefcase,
  Calendar,
  CalendarClock,
  Clock,
  FolderGit2,
  Laptop,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingCart,
  User,
  Users,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import dynamic from "next/dynamic"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useFormatters } from "@/i18n"
import { Can, PERMISSIONS, useAuth } from "@/features/auth"
import type { Employee } from "../types"
import { EmployeeInfoCard } from "./employee-info-card"
import { EmployeeStatusBadge } from "./employee-status-badge"
import { EmployeeAssignedAssets } from "@/features/assets/components"

const EmployeeEditDialog = dynamic(() =>
  import("./employee-edit-dialog").then((m) => m.EmployeeEditDialog),
)

const EmployeeDeleteDialog = dynamic(() =>
  import("./employee-delete-dialog").then((m) => m.EmployeeDeleteDialog),
)

const ApprovalRequestDialog = dynamic(() =>
  import("@/features/approvals/components/approval-request-dialog").then(
    (m) => m.ApprovalRequestDialog,
  ),
)

export interface EmployeeDetailViewProps {
  employee: Employee
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "EM"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function EmployeeDetailView({ employee }: EmployeeDetailViewProps) {
  const t = useTranslations("employees.detail")
  const tEmp = useTranslations("employees")
  const tCommon = useTranslations("common")
  const { formatDate } = useFormatters()
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const initials = getInitials(employee.fullName)
  const backHref = isEmployeeSelfScoped ? "/dashboard" : "/employees"
  const backLabel = isEmployeeSelfScoped ? t("backToDashboard") : t("backToEmployees")
  const canSubmitEmployeeApproval =
    hasPermission(PERMISSIONS.approvalsCreate) &&
    (user.employeeId === employee.id || hasPermission(PERMISSIONS.approvalsManage))
  const requesterPreset = {
    id: employee.id,
    fullName: employee.fullName,
    employeeNumber: employee.employeeNumber,
    department: employee.department,
    position: employee.position,
  }

  return (
    <article data-testid={`employee-detail-${employee.id}`} className="flex flex-col gap-6">
      {/* Back button navigation */}
      <nav aria-label={tCommon("backNav")}>
        <Link
          href={backHref}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-2 text-muted-foreground transition-colors hover:text-foreground",
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {backLabel}
        </Link>
      </nav>

      {/* Hero profile card */}
      <Card as="header" className="p-4 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <Avatar
              size="xl"
              className="size-14 shrink-0 ring-4 ring-primary/10 sm:size-16"
              aria-label={t("avatarAria", { name: employee.fullName })}
            >
              <AvatarFallback className="bg-primary/10 text-lg font-bold tracking-wider text-primary sm:text-xl">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                  {employee.fullName}
                </h1>
                {isEmployeeSelfScoped && (
                  <Badge
                    variant="outline"
                    data-testid="self-profile-badge"
                    className="border-primary/30 bg-primary/5 px-2 py-0.5 text-xs font-medium text-primary"
                  >
                    {t("selfProfileBadge")}
                  </Badge>
                )}
                {employee.isManager && (
                  <Badge
                    variant="secondary"
                    className="flex items-center gap-1 px-2 py-0.5 text-xs font-medium"
                  >
                    <ShieldCheck className="size-3.5 text-primary" />
                    {tEmp("managerBadge")}
                  </Badge>
                )}
                <EmployeeStatusBadge status={employee.status} />
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground sm:text-sm">
                <span className="font-mono font-medium text-foreground">
                  {employee.employeeNumber}
                </span>
                <span aria-hidden="true">•</span>
                <span>{employee.position}</span>
                <span aria-hidden="true">•</span>
                <span>{employee.department}</span>
              </div>
            </div>
          </div>

          {/* Quick contact and edit actions */}
          <div
            role="group"
            aria-label={t("actionsAria")}
            className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
          >
            <Can permission={PERMISSIONS.employeesUpdate}>
              <EmployeeEditDialog employee={employee} />
            </Can>
            <Can permission={PERMISSIONS.employeesDelete}>
              <EmployeeDeleteDialog employee={employee} redirectToIndex />
            </Can>
            <a
              href={`mailto:${employee.email}`}
              aria-label={tEmp("mobile.emailAria", {
                name: employee.fullName,
                email: employee.email,
              })}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "flex-1 gap-1.5 text-xs sm:flex-initial",
              )}
            >
              <Mail className="size-3.5" aria-hidden="true" /> {t("sendEmail")}
            </a>
            {employee.phone && (
              <a
                href={`tel:${employee.phone}`}
                aria-label={tEmp("mobile.callAria", {
                  name: employee.fullName,
                  phone: employee.phone,
                })}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "flex-1 gap-1.5 text-xs sm:flex-initial",
                )}
              >
                <Phone className="size-3.5" aria-hidden="true" /> {t("call")}
              </a>
            )}
          </div>
        </div>

        {canSubmitEmployeeApproval && (
          <div
            role="group"
            aria-label={t("approvalActionsAria")}
            data-testid="employee-approval-actions"
            className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4"
          >
            <span className="mr-1 text-xs font-medium text-muted-foreground">
              {t("approvalActionsLabel")}
            </span>
            <ApprovalRequestDialog
              defaultRequestType="leave"
              lockedRequestType
              defaultRequesterEmployee={requesterPreset}
              title={t("requestLeaveTitle")}
              description={t("requestLeaveDesc", { name: employee.fullName })}
              trigger={
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  data-testid="employee-request-leave-button"
                >
                  <CalendarClock className="size-3.5" aria-hidden="true" />
                  <span>{t("requestLeave")}</span>
                </Button>
              }
            />
            <ApprovalRequestDialog
              defaultRequestType="promotion"
              lockedRequestType
              defaultRequesterEmployee={requesterPreset}
              title={t("requestPromotionTitle")}
              description={t("requestPromotionDesc", { name: employee.fullName })}
              trigger={
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  data-testid="employee-request-promotion-button"
                >
                  <Award className="size-3.5" aria-hidden="true" />
                  <span>{t("requestPromotion")}</span>
                </Button>
              }
            />
            <ApprovalRequestDialog
              defaultRequestType="equipment_purchase"
              lockedRequestType
              defaultRequesterEmployee={requesterPreset}
              title={t("requestEquipmentTitle")}
              description={t("requestEquipmentDesc", { name: employee.fullName })}
              trigger={
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  data-testid="employee-request-equipment-button"
                >
                  <ShoppingCart className="size-3.5" aria-hidden="true" />
                  <span>{t("requestEquipment")}</span>
                </Button>
              }
            />
          </div>
        )}
      </Card>

      {/* Tabs Layout */}
      <Tabs defaultValue="overview" className="flex flex-col gap-6">
        <TabsList
          aria-label={t("tabsAria")}
          className="grid h-10 w-full grid-cols-4 p-1 sm:inline-flex sm:h-10 sm:w-auto"
        >
          <TabsTrigger
            value="overview"
            className="h-full gap-1.5 px-1 py-1.5 text-xs whitespace-nowrap sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Building2 className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span>{t("tabs.overview")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="projects"
            className="h-full gap-1.5 px-1 py-1.5 text-xs whitespace-nowrap sm:gap-2 sm:px-3 sm:text-sm"
          >
            <FolderGit2 className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span>
              {t("tabs.projects")}
              <span className="hidden sm:inline">{t("tabs.projectsSuffix")}</span>
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="assets"
            className="h-full gap-1.5 px-1 py-1.5 text-xs whitespace-nowrap sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Laptop className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span>
              {t("tabs.assets")}
              <span className="hidden sm:inline">{t("tabs.assetsSuffix")}</span>
            </span>
          </TabsTrigger>
          <TabsTrigger
            value="activity"
            className="h-full gap-1.5 px-1 py-1.5 text-xs whitespace-nowrap sm:gap-2 sm:px-3 sm:text-sm"
          >
            <Clock className="size-3.5 shrink-0 sm:size-4" aria-hidden="true" />
            <span>
              {t("tabs.activity")}
              <span className="hidden sm:inline">{t("tabs.activitySuffix")}</span>
            </span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Overview */}
        <TabsContent value="overview" keepMounted className="mt-0">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Employment Information */}
            <EmployeeInfoCard
              id="employment-details-title"
              title={t("employmentDetails")}
              icon={Building2}
            >
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("department")}</dt>
                  <dd className="text-right font-medium text-foreground">{employee.department}</dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("position")}</dt>
                  <dd className="flex items-center gap-1 text-right font-medium text-foreground">
                    <Briefcase className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {employee.position}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("status")}</dt>
                  <dd>
                    <EmployeeStatusBadge status={employee.status} />
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("hireDate")}</dt>
                  <dd className="flex items-center gap-1 text-right font-medium text-foreground">
                    <Calendar className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <time dateTime={employee.hireDate}>{formatDate(employee.hireDate)}</time>
                  </dd>
                </div>
              </dl>
            </EmployeeInfoCard>

            {/* Role & Hierarchy */}
            <EmployeeInfoCard id="role-hierarchy-title" title={t("roleHierarchy")} icon={Users}>
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("roleLevel")}</dt>
                  <dd className="text-right font-medium text-foreground">
                    {employee.isManager ? tEmp("roles.management") : tEmp("roles.ic")}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("directManager")}</dt>
                  <dd className="text-right text-sm font-medium text-foreground">
                    {employee.manager ? (
                      isEmployeeSelfScoped ? (
                        <span>
                          {employee.manager.fullName}{" "}
                          <span className="font-mono text-xs text-muted-foreground">
                            ({employee.manager.employeeNumber})
                          </span>
                        </span>
                      ) : (
                        <Link
                          href={`/employees/${employee.manager.id}`}
                          className="text-primary hover:underline"
                        >
                          {employee.manager.fullName}{" "}
                          <span className="font-mono text-xs">
                            ({employee.manager.employeeNumber})
                          </span>
                        </Link>
                      )
                    ) : employee.managerId ? (
                      isEmployeeSelfScoped ? (
                        <span className="font-mono">ID #{employee.managerId}</span>
                      ) : (
                        <Link
                          href={`/employees/${employee.managerId}`}
                          className="font-mono text-primary hover:underline"
                        >
                          ID #{employee.managerId}
                        </Link>
                      )
                    ) : (
                      <span className="font-sans text-xs text-muted-foreground">
                        {tEmp("roles.topLevel")}
                      </span>
                    )}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("assignedProject")}</dt>
                  <dd className="flex items-center gap-1 text-right font-medium text-foreground">
                    <FolderGit2 className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    {employee.project ? (
                      <span>
                        {employee.project.name}{" "}
                        <span className="font-mono text-xs text-muted-foreground">
                          ({employee.project.projectCode})
                        </span>
                      </span>
                    ) : employee.projectId ? (
                      <span className="font-mono">ID #{employee.projectId}</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{t("notAssigned")}</span>
                    )}
                  </dd>
                </div>
              </dl>
            </EmployeeInfoCard>

            {/* Contact & Identification */}
            <EmployeeInfoCard
              id="contact-identification-title"
              title={t("contactIdentification")}
              icon={User}
              className="md:col-span-2 lg:col-span-1"
            >
              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("employeeId")}</dt>
                  <dd className="text-right font-mono font-medium text-foreground">
                    {employee.employeeNumber}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("systemId")}</dt>
                  <dd className="text-right font-mono text-xs text-muted-foreground">
                    {employee.id}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-muted-foreground">{t("email")}</dt>
                  <dd className="min-w-0">
                    <a
                      href={`mailto:${employee.email}`}
                      className="block max-w-[170px] truncate text-right font-medium text-primary hover:underline sm:max-w-[280px] md:max-w-[200px] lg:max-w-[180px] xl:max-w-none"
                      title={employee.email}
                    >
                      {employee.email}
                    </a>
                  </dd>
                </div>

                {employee.phone && (
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("phone")}</dt>
                    <dd className="text-right">
                      <a
                        href={`tel:${employee.phone}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {employee.phone}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </EmployeeInfoCard>
          </div>
        </TabsContent>

        {/* Tab 2: Projects & Team */}
        <TabsContent value="projects" keepMounted className="mt-0">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
              <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
                <FolderGit2 className="size-4 text-primary" aria-hidden="true" />
                <div>
                  <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                    {t("projectAssignment")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t("projectAssignmentDesc")}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("projectName")}</dt>
                    <dd className="text-right font-medium text-foreground">
                      {employee.project ? (
                        employee.project.name
                      ) : employee.projectId ? (
                        <span className="font-mono text-muted-foreground">
                          ID #{employee.projectId}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("notAssigned")}</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("projectCode")}</dt>
                    <dd className="font-mono font-medium text-foreground">
                      {employee.project ? (
                        employee.project.projectCode
                      ) : employee.projectId ? (
                        `ID #${employee.projectId}`
                      ) : (
                        <span className="font-sans text-xs text-muted-foreground">-</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("departmentScope")}</dt>
                    <dd className="text-right font-medium text-foreground">
                      {employee.department}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("roleOnProject")}</dt>
                    <dd className="text-right font-medium text-foreground">{employee.position}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("employeeStatus")}</dt>
                    <dd>
                      <EmployeeStatusBadge status={employee.status} />
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
              <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
                <Users className="size-4 text-primary" aria-hidden="true" />
                <div>
                  <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                    {t("reportingHierarchy")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t("reportingHierarchyDesc")}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="flex flex-col gap-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("leadershipRole")}</dt>
                    <dd className="text-right font-medium text-foreground">
                      {employee.isManager ? tEmp("roles.teamManagerLead") : tEmp("roles.ic")}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("reportingTo")}</dt>
                    <dd className="text-right text-sm font-medium text-foreground">
                      {employee.manager ? (
                        isEmployeeSelfScoped ? (
                          <span>
                            {employee.manager.fullName}{" "}
                            <span className="font-mono text-xs text-muted-foreground">
                              ({employee.manager.employeeNumber})
                            </span>
                          </span>
                        ) : (
                          <Link
                            href={`/employees/${employee.manager.id}`}
                            className="text-primary hover:underline"
                          >
                            {employee.manager.fullName}{" "}
                            <span className="font-mono text-xs">
                              ({employee.manager.employeeNumber})
                            </span>
                          </Link>
                        )
                      ) : employee.managerId ? (
                        isEmployeeSelfScoped ? (
                          <span className="font-mono">ID #{employee.managerId}</span>
                        ) : (
                          <Link
                            href={`/employees/${employee.managerId}`}
                            className="font-mono text-primary hover:underline"
                          >
                            ID #{employee.managerId}
                          </Link>
                        )
                      ) : (
                        <span className="font-sans text-xs text-muted-foreground">
                          {tEmp("roles.topLevelExecutive")}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-muted-foreground">{t("division")}</dt>
                    <dd className="text-right font-medium text-foreground">
                      {t("divisionName", { department: employee.department })}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3: Assets & Inventory (lazy-mounted & lazy-fetched when opened) */}
        <TabsContent value="assets" className="mt-0">
          <EmployeeAssignedAssets employeeId={employee.id} employeeName={employee.fullName} />
        </TabsContent>

        {/* Tab 4: Activity Log */}
        <TabsContent value="activity" keepMounted className="mt-0">
          <Card className="flex flex-col gap-4 p-4 shadow-2xs sm:p-5">
            <CardHeader className="flex flex-row items-center gap-2 border-b border-border/60 p-0 pb-3">
              <Clock className="size-4 text-primary" aria-hidden="true" />
              <div>
                <CardTitle as="h2" className="text-sm font-semibold text-foreground">
                  {t("activityTitle")}
                </CardTitle>
                <CardDescription className="text-xs">{t("activityDesc")}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div
                data-testid="employee-activity-empty"
                className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 p-8 text-center"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Clock className="size-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">{t("activityEmptyTitle")}</p>
                  <p className="max-w-md text-xs text-muted-foreground">
                    {t("activityEmptyDesc", { date: formatDate(employee.hireDate) })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </article>
  )
}
