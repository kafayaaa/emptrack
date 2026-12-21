"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import {
  ArrowRight,
  Box,
  Briefcase,
  Building2,
  Calendar,
  FolderKanban,
  Laptop,
  Mail,
  Monitor,
  PackageOpen,
  Phone,
  Save,
  Smartphone,
  UserCheck,
  UserRound,
  UserX,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PERMISSIONS, useAuth, type AuthUser } from "@/features/auth"
import { useFormatters } from "@/i18n"
import { applyServerValidationErrors } from "@/lib/form"
import { useUpdateProfile } from "../hooks/use-profile"
import {
  createUpdateProfileSchema,
  type AssignedAssetSummary,
  type ProfileEmployee,
  type UpdateProfileInput,
} from "../schema/profile.schema"

function getAssetCategoryIcon(category: string) {
  switch (category) {
    case "Laptop":
      return <Laptop className="size-4 shrink-0" aria-hidden="true" />
    case "Monitor":
      return <Monitor className="size-4 shrink-0" aria-hidden="true" />
    case "Mobile Device":
      return <Smartphone className="size-4 shrink-0" aria-hidden="true" />
    default:
      return <Box className="size-4 shrink-0" aria-hidden="true" />
  }
}

export interface ProfileAccountTabProps {
  user: AuthUser
  employee: ProfileEmployee | null
}

export function ProfileAccountTab({ user, employee }: ProfileAccountTabProps) {
  const router = useRouter()
  const t = useTranslations("profile.account")
  const tCommon = useTranslations("common")
  const tEmpStatus = useTranslations("employees.status")
  const tAssetStatus = useTranslations("assets.status")
  const tVal = useTranslations("validation")
  const { formatDate } = useFormatters()
  const { hasPermission, isEmployeeSelfScoped } = useAuth()
  const updateProfileMutation = useUpdateProfile()

  const canViewEmployees = hasPermission(PERMISSIONS.employeesView)
  const canViewAssets = hasPermission(PERMISSIONS.assetsView)

  const schema = React.useMemo(
    () =>
      createUpdateProfileSchema({
        nameRequired: tVal("nameRequired"),
        nameMin: tVal("nameMin"),
        nameMax: tVal("nameMax"),
        nameNoHtml: tVal("nameNoHtml"),
      }),
    [tVal],
  )

  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name,
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = form

  function getEmployeeStatusLabel(status: string): string {
    if (status === "active" || status === "on_leave" || status === "inactive") {
      return tEmpStatus(status)
    }
    return status
  }

  function getAssetStatusLabel(status: string): string {
    if (
      status === "assigned" ||
      status === "available" ||
      status === "maintenance" ||
      status === "retired"
    ) {
      return tAssetStatus(status)
    }
    return status
  }

  async function onSubmit(values: UpdateProfileInput) {
    try {
      const updated = await updateProfileMutation.mutateAsync(values)
      reset({ name: updated.user.name })
      toast.success(t("saveSuccess"))
      router.refresh()
    } catch (error) {
      const mapped = applyServerValidationErrors(error, setError, {
        allowedFields: ["name"],
      })
      if (mapped.mappedCount === 0) {
        toast.error(mapped.unmappedMessages[0] ?? t("saveError"))
      }
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card data-testid="profile-account-form-card">
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            {t("title")}
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="profile-name">{t("nameLabel")}</Label>
              <Input
                id="profile-name"
                type="text"
                autoComplete="name"
                placeholder={t("namePlaceholder")}
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="profile-email">{t("emailLabel")}</Label>
              <Input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                readOnly
                className="bg-muted/50"
              />
              <p className="text-xs text-muted-foreground">{t("emailHint")}</p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t("roleLabel")}</span>
              <div className="flex flex-wrap gap-1.5">
                {user.roles.map((role) => (
                  <Badge key={role} variant="secondary">
                    {role}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t("statusLabel")}</span>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={user.isActive ? "default" : "destructive"}>
                  {user.isActive ? t("accountActive") : t("accountInactive")}
                </Badge>
                {user.createdAt && (
                  <span className="text-xs text-muted-foreground">
                    {t("registeredOn", { date: formatDate(user.createdAt) })}
                  </span>
                )}
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex justify-end border-t border-border/60 pt-4">
            <Button
              type="submit"
              disabled={!isDirty || isSubmitting || updateProfileMutation.isPending}
              data-testid="btn-save-profile"
              className="gap-2"
            >
              <Save className="size-4" aria-hidden="true" />
              {isSubmitting || updateProfileMutation.isPending
                ? tCommon("saving")
                : tCommon("saveChanges")}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {employee ? (
        <>
          <Card data-testid="profile-linked-employee-card">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <UserCheck className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle as="h2" className="text-base">
                    {t("linkedTitle")}
                  </CardTitle>
                  <CardDescription>{t("linkedDesc")}</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {employee.employeeNumber}
                </Badge>
                <Badge variant={employee.status === "active" ? "secondary" : "outline"}>
                  {getEmployeeStatusLabel(employee.status)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <UserRound
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("employeeName")}</p>
                  <p className="truncate text-sm font-medium">{employee.fullName}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building2
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("department")}</p>
                  <p className="truncate text-sm font-medium">{employee.department}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Briefcase
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("position")}</p>
                  <p className="truncate text-sm font-medium">{employee.position}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("workEmail")}</p>
                  <p className="truncate text-sm font-medium">{employee.email}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("phone")}</p>
                  <p className="truncate text-sm font-medium">{employee.phone || "-"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t("hireDate")}</p>
                  <p className="truncate text-sm font-medium">{formatDate(employee.hireDate)}</p>
                </div>
              </div>

              {employee.project && (
                <div className="flex items-start gap-2.5">
                  <FolderKanban
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{t("project")}</p>
                    <p className="truncate text-sm font-medium">
                      {employee.project.name}{" "}
                      <span className="font-mono text-xs text-muted-foreground">
                        ({employee.project.projectCode})
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {employee.manager && (
                <div className="flex items-start gap-2.5">
                  <UserCheck
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{t("directManager")}</p>
                    {!isEmployeeSelfScoped && canViewEmployees ? (
                      <Link
                        href={`/employees/${employee.manager.id}`}
                        className="truncate text-sm font-medium text-primary hover:underline"
                      >
                        {employee.manager.fullName}
                      </Link>
                    ) : (
                      <p className="truncate text-sm font-medium">{employee.manager.fullName}</p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
            {canViewEmployees && (
              <CardFooter className="flex justify-end border-t border-border/60 pt-4">
                <Link
                  href={`/employees/${employee.id}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
                >
                  <span>{t("viewEmployeeDetail")}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardFooter>
            )}
          </Card>

          <Card data-testid="profile-assigned-assets-card">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Laptop className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle as="h2" className="text-base">
                    {t("assetsTitle")}
                  </CardTitle>
                  <CardDescription>{t("assetsDesc")}</CardDescription>
                </div>
              </div>
              <Badge variant="secondary" className="w-fit text-xs">
                {t("assetsCount", { count: employee.assignedAssets.length })}
              </Badge>
            </CardHeader>
            <CardContent>
              {employee.assignedAssets.length === 0 ? (
                <div
                  data-testid="profile-assigned-assets-empty"
                  className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 p-8 text-center"
                >
                  <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <PackageOpen className="size-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-foreground">{t("assetsEmptyTitle")}</p>
                  <p className="text-xs text-muted-foreground">{t("assetsEmptyDesc")}</p>
                </div>
              ) : (
                <div
                  data-testid="profile-assigned-assets-list"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {employee.assignedAssets.map((asset: AssignedAssetSummary) => (
                    <div
                      key={asset.id}
                      data-testid={`profile-asset-item-${asset.id}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 p-3"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          {getAssetCategoryIcon(asset.category)}
                        </div>
                        <div className="min-w-0 text-xs">
                          {canViewAssets ? (
                            <Link
                              href={`/assets/${asset.id}`}
                              className="block truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                            >
                              {asset.name}
                            </Link>
                          ) : (
                            <p className="truncate text-sm font-medium text-foreground">
                              {asset.name}
                            </p>
                          )}
                          <p className="truncate text-muted-foreground">{asset.model}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                            <span className="font-mono font-medium text-foreground">
                              {asset.assetTag}
                            </span>
                            {asset.serialNumber && (
                              <>
                                <span>•</span>
                                <span className="truncate font-mono">{asset.serialNumber}</span>
                              </>
                            )}
                          </div>
                          {asset.assignedAt && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {t("assignedOn", { date: formatDate(asset.assignedAt) })}
                            </p>
                          )}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {getAssetStatusLabel(asset.status)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            {canViewAssets && employee.assignedAssets.length > 0 && (
              <CardFooter className="flex justify-end border-t border-border/60 pt-4">
                <Link
                  href={isEmployeeSelfScoped ? "/assets" : `/assets?assignedToId=${employee.id}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
                >
                  <span>{isEmployeeSelfScoped ? t("viewMyAssets") : t("manageAssets")}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </CardFooter>
            )}
          </Card>
        </>
      ) : (
        <Card data-testid="profile-no-employee">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserX className="size-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-foreground">{t("noEmployeeTitle")}</p>
            <p className="max-w-md text-xs text-muted-foreground">{t("noEmployeeDesc")}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
