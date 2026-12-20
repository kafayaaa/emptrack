"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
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
import { Button } from "@/components/ui/button"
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
import { formatDate } from "@/lib/date"
import { applyServerValidationErrors } from "@/lib/form"
import { useUpdateProfile } from "../hooks/use-profile"
import {
  updateProfileSchema,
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

function getEmployeeStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Aktif"
    case "on_leave":
      return "Cuti"
    case "inactive":
      return "Nonaktif"
    default:
      return status
  }
}

function getAssetStatusLabel(status: string): string {
  switch (status) {
    case "assigned":
      return "Dipinjam"
    case "available":
      return "Tersedia"
    case "maintenance":
      return "Perawatan"
    case "retired":
      return "Pensiun"
    default:
      return status
  }
}

export interface ProfileAccountTabProps {
  user: AuthUser
  employee: ProfileEmployee | null
}

export function ProfileAccountTab({ user, employee }: ProfileAccountTabProps) {
  const router = useRouter()
  const { hasPermission, isEmployeeSelfScoped } = useAuth()
  const updateProfileMutation = useUpdateProfile()

  const canViewEmployees = hasPermission(PERMISSIONS.employeesView)
  const canViewAssets = hasPermission(PERMISSIONS.assetsView)

  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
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

  async function onSubmit(values: UpdateProfileInput) {
    try {
      const updated = await updateProfileMutation.mutateAsync(values)
      reset({ name: updated.user.name })
      toast.success("Profil berhasil diperbarui.")
      router.refresh()
    } catch (error) {
      const mapped = applyServerValidationErrors(error, setError, {
        allowedFields: ["name"],
      })
      if (mapped.mappedCount === 0) {
        toast.error(mapped.unmappedMessages[0] ?? "Gagal memperbarui profil. Silakan coba lagi.")
      }
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card data-testid="profile-account-form-card">
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            Informasi Akun
          </CardTitle>
          <CardDescription>
            Perbarui nama tampilan akun Anda. Perubahan role, status aktif, dan email dikelola oleh
            administrator.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="profile-name">Nama Lengkap</Label>
              <Input
                id="profile-name"
                type="text"
                autoComplete="name"
                placeholder="Masukkan nama lengkap"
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
              <Label htmlFor="profile-email">Alamat Email</Label>
              <Input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                readOnly
                className="bg-muted/50"
              />
              <p className="text-xs text-muted-foreground">
                Email akun bersifat read-only demi keamanan autentikasi.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Role & Akses</span>
              <div className="flex flex-wrap gap-1.5">
                {user.roles.map((role) => (
                  <Badge key={role} variant="secondary">
                    {role}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Status & Bergabung</span>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={user.isActive ? "default" : "destructive"}>
                  {user.isActive ? "Akun Aktif" : "Nonaktif"}
                </Badge>
                {user.createdAt && (
                  <span className="text-xs text-muted-foreground">
                    Terdaftar {formatDate(user.createdAt)}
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
                ? "Menyimpan..."
                : "Simpan Perubahan"}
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
                    Karyawan Terhubung
                  </CardTitle>
                  <CardDescription>
                    Informasi kepegawaian yang tertaut ke akun EmpTrack Anda
                  </CardDescription>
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
                  <p className="text-xs text-muted-foreground">Nama Karyawan</p>
                  <p className="truncate text-sm font-medium">{employee.fullName}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building2
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Departemen</p>
                  <p className="truncate text-sm font-medium">{employee.department}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Briefcase
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Jabatan</p>
                  <p className="truncate text-sm font-medium">{employee.position}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Email Kerja</p>
                  <p className="truncate text-sm font-medium">{employee.email}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Telepon</p>
                  <p className="truncate text-sm font-medium">{employee.phone || "-"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Tanggal Bergabung</p>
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
                    <p className="text-xs text-muted-foreground">Proyek</p>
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
                    <p className="text-xs text-muted-foreground">Atasan Langsung</p>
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
                <Link href={`/employees/${employee.id}`}>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <span>Lihat Detail Karyawan</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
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
                    Aset yang Sedang Dipegang
                  </CardTitle>
                  <CardDescription>
                    Ringkasan perangkat inventaris yang saat ini ditugaskan kepada Anda
                  </CardDescription>
                </div>
              </div>
              <Badge variant="secondary" className="w-fit text-xs">
                {employee.assignedAssets.length} Aset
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
                  <p className="text-sm font-medium text-foreground">
                    Belum ada aset yang sedang dipinjam
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Perangkat yang ditugaskan oleh tim inventaris akan tampil di sini.
                  </p>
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
                              Ditugaskan: {formatDate(asset.assignedAt)}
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
                >
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <span>{isEmployeeSelfScoped ? "Lihat Aset Saya" : "Kelola Aset"}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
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
            <p className="text-sm font-medium text-foreground">
              Akun belum terhubung ke data karyawan
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Hubungi Super Admin atau HR Staff jika akun ini perlu ditautkan ke record karyawan
              untuk melihat informasi jabatan, departemen, dan aset yang dipinjam.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
