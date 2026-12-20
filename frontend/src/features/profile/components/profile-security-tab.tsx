"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Trash2,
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
} from "@/components/ui/alert-dialog"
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
import { Skeleton } from "@/components/ui/skeleton"
import { applyServerValidationErrors } from "@/lib/form"
import {
  useActiveSessions,
  useChangePassword,
  useLogoutAllSessions,
  useRevokeSession,
} from "../hooks/use-profile"
import {
  changePasswordSchema,
  type ChangePasswordInput,
  type SessionToken,
} from "../schema/profile.schema"

function formatTimestamp(value?: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export function ProfileSecurityTab() {
  const router = useRouter()
  const queryClient = useQueryClient()

  const [showCurrent, setShowCurrent] = React.useState(false)
  const [showNext, setShowNext] = React.useState(false)
  const [showConfirm, setShowConfirm] = React.useState(false)
  const [sessionToRevoke, setSessionToRevoke] = React.useState<SessionToken | null>(null)
  const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = React.useState(false)

  const changePasswordMutation = useChangePassword()
  const revokeSessionMutation = useRevokeSession()
  const logoutAllMutation = useLogoutAllSessions()

  const {
    data: sessionsData,
    isLoading: isLoadingSessions,
    isError: isSessionsError,
    error: sessionsError,
    refetch: refetchSessions,
    isFetching: isFetchingSessions,
  } = useActiveSessions(true)

  const sessions = sessionsData?.data ?? []

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      newPasswordConfirmation: "",
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = form

  async function onSubmitPassword(values: ChangePasswordInput) {
    try {
      const result = await changePasswordMutation.mutateAsync(values)
      reset()
      const suffix =
        result.revokedSessionsCount > 0
          ? ` ${result.revokedSessionsCount} sesi perangkat lain telah dicabut.`
          : ""
      toast.success(`Password berhasil diperbarui.${suffix}`)
    } catch (error) {
      const mapped = applyServerValidationErrors(error, setError, {
        allowedFields: ["currentPassword", "newPassword", "newPasswordConfirmation"],
      })
      if (mapped.mappedCount === 0) {
        toast.error(mapped.unmappedMessages[0] ?? "Gagal mengganti password. Silakan coba lagi.")
      }
    }
  }

  async function handleConfirmRevokeSession() {
    if (!sessionToRevoke || revokeSessionMutation.isPending) return
    const target = sessionToRevoke

    try {
      const result = await revokeSessionMutation.mutateAsync(target.id)
      setSessionToRevoke(null)

      if (result.revokedCurrent) {
        await queryClient.cancelQueries()
        queryClient.clear()
        toast.success("Sesi saat ini berhasil diakhiri.")
        router.replace("/login")
        router.refresh()
        return
      }

      toast.success("Sesi perangkat berhasil dicabut.")
    } catch {
      toast.error("Gagal mencabut sesi perangkat. Silakan coba lagi.")
    }
  }

  async function handleConfirmLogoutAll() {
    if (logoutAllMutation.isPending) return
    try {
      await logoutAllMutation.mutateAsync()
      setConfirmLogoutAllOpen(false)
      await queryClient.cancelQueries()
      queryClient.clear()
      toast.success("Berhasil keluar dari semua perangkat.")
      router.replace("/login")
      router.refresh()
    } catch {
      toast.error("Gagal logout dari semua perangkat. Silakan coba lagi.")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card data-testid="profile-change-password-card">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="size-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle as="h2" className="text-base">
                Ganti Password
              </CardTitle>
              <CardDescription>
                Setelah password diubah, seluruh sesi di perangkat lain akan otomatis dicabut.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmitPassword)} noValidate>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="current-password">Password Saat Ini</Label>
              <div className="relative">
                <Input
                  id="current-password"
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan password saat ini"
                  className="pr-10"
                  aria-invalid={Boolean(errors.currentPassword)}
                  {...register("currentPassword")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={
                    showCurrent ? "Sembunyikan password saat ini" : "Lihat password saat ini"
                  }
                  className="absolute top-1/2 right-2 -translate-y-1/2"
                >
                  {showCurrent ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </Button>
              </div>
              {errors.currentPassword && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="new-password">Password Baru</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showNext ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter"
                    className="pr-10"
                    aria-invalid={Boolean(errors.newPassword)}
                    {...register("newPassword")}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setShowNext((prev) => !prev)}
                    aria-label={showNext ? "Sembunyikan password baru" : "Lihat password baru"}
                    className="absolute top-1/2 right-2 -translate-y-1/2"
                  >
                    {showNext ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                </div>
                {errors.newPassword && (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="confirm-new-password">Konfirmasi Password Baru</Label>
                <div className="relative">
                  <Input
                    id="confirm-new-password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Ulangi password baru"
                    className="pr-10"
                    aria-invalid={Boolean(errors.newPasswordConfirmation)}
                    {...register("newPasswordConfirmation")}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm
                        ? "Sembunyikan konfirmasi password baru"
                        : "Lihat konfirmasi password baru"
                    }
                    className="absolute top-1/2 right-2 -translate-y-1/2"
                  >
                    {showConfirm ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                </div>
                {errors.newPasswordConfirmation && (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.newPasswordConfirmation.message}
                  </p>
                )}
              </div>
            </div>

            <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Syarat password: minimal 8 karakter, mencakup huruf besar, huruf kecil, angka, dan
              simbol, serta berbeda dari password saat ini.
            </p>
          </CardContent>
          <CardFooter className="flex justify-end border-t border-border/60 pt-4">
            <Button
              type="submit"
              disabled={isSubmitting || changePasswordMutation.isPending}
              data-testid="btn-change-password"
              className="gap-2"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {isSubmitting || changePasswordMutation.isPending
                ? "Memperbarui..."
                : "Perbarui Password"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card data-testid="profile-active-sessions-card">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MonitorSmartphone className="size-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle as="h2" className="text-base">
                Sesi Aktif & Perangkat
              </CardTitle>
              <CardDescription>
                Pantau dan cabut akses dari browser atau perangkat yang sedang login.
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFetchingSessions}
              onClick={() => void refetchSessions()}
              className="gap-1.5"
            >
              <RefreshCw
                className={`size-3.5 ${isFetchingSessions ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Muat Ulang
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmLogoutAllOpen(true)}
              data-testid="btn-logout-all-devices"
              className="gap-1.5"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Logout Semua Perangkat
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingSessions ? (
            <div className="flex flex-col gap-3" data-testid="sessions-loading">
              {[1, 2].map((i) => (
                <div key={i} className="rounded-lg border border-border/60 p-4">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="mt-2 h-3 w-72" />
                </div>
              ))}
            </div>
          ) : isSessionsError ? (
            <div
              data-testid="sessions-error"
              className="flex flex-col items-center justify-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center text-xs"
            >
              <CircleAlert className="size-5 text-destructive" aria-hidden="true" />
              <p className="font-medium text-destructive">Gagal memuat daftar sesi aktif</p>
              <p className="text-muted-foreground">
                {sessionsError?.message ?? "Terjadi kesalahan sistem."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void refetchSessions()}
                className="mt-1 gap-1.5"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Coba Lagi
              </Button>
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tidak ada sesi aktif yang ditemukan.
            </p>
          ) : (
            <div className="flex flex-col gap-3" data-testid="sessions-list">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  data-testid={`session-item-${session.id}`}
                  className={`flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center ${
                    session.isCurrent
                      ? "border-primary/40 bg-primary/5"
                      : "border-border/60 bg-background"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                      <MonitorSmartphone className="size-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-foreground">
                          {session.name || "Sesi Web"}
                        </p>
                        {session.isCurrent && (
                          <Badge variant="default" className="text-[10px]">
                            Sesi Saat Ini
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>Terakhir aktif: {formatTimestamp(session.lastUsedAt)}</span>
                        <span>Dibuat: {formatTimestamp(session.createdAt)}</span>
                        {session.expiresAt && (
                          <span>Berakhir: {formatTimestamp(session.expiresAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={session.isCurrent ? "outline" : "destructive"}
                    size="sm"
                    onClick={() => setSessionToRevoke(session)}
                    data-testid={`btn-revoke-session-${session.id}`}
                    className="shrink-0 gap-1.5"
                  >
                    {session.isCurrent ? (
                      <>
                        <LogOut className="size-3.5" aria-hidden="true" />
                        Keluar Sesi Ini
                      </>
                    ) : (
                      <>
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Cabut Sesi
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={sessionToRevoke !== null}
        onOpenChange={(open) => {
          if (!open) setSessionToRevoke(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {sessionToRevoke?.isCurrent ? "Keluar dari sesi saat ini?" : "Cabut sesi perangkat?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {sessionToRevoke?.isCurrent
                ? "Anda akan langsung keluar dari sesi browser ini dan diarahkan ke halaman login."
                : `Sesi "${sessionToRevoke?.name ?? "Sesi Web"}" akan langsung dihentikan dan perangkat tersebut harus login ulang.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeSessionMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant={sessionToRevoke?.isCurrent ? "default" : "destructive"}
              disabled={revokeSessionMutation.isPending}
              onClick={() => void handleConfirmRevokeSession()}
              data-testid="btn-confirm-revoke-session"
            >
              {revokeSessionMutation.isPending
                ? "Memproses..."
                : sessionToRevoke?.isCurrent
                  ? "Keluar"
                  : "Cabut Sesi"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmLogoutAllOpen} onOpenChange={setConfirmLogoutAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Logout dari semua perangkat?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh sesi aktif termasuk sesi browser saat ini akan dicabut. Anda harus login
              kembali untuk mengakses EmpTrack.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={logoutAllMutation.isPending}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={logoutAllMutation.isPending}
              onClick={() => void handleConfirmLogoutAll()}
              data-testid="btn-confirm-logout-all"
            >
              {logoutAllMutation.isPending ? "Memproses..." : "Logout Semua"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
