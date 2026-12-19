"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { LockIcon, MailIcon, Loader2Icon, AlertCircleIcon, ClockAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError } from "@/lib/api-client"
import { sanitizeRedirectPath, type AuthExpiryReason } from "@/lib/auth-cookie"
import { loginWithCredentials } from "../api/auth.api"
import { loginCredentialsSchema, type LoginCredentials } from "../schema/auth.schema"

const AUTH_EXPIRY_MESSAGES: Record<AuthExpiryReason, string> = {
  expired: "Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.",
  idle: "Sesi Anda telah berakhir karena tidak ada aktivitas (idle timeout). Silakan masuk kembali untuk melanjutkan.",
  inactive:
    "Akun Anda sudah tidak aktif. Silakan hubungi administrator untuk informasi lebih lanjut.",
}

interface LoginFormProps {
  redirectPath?: string
  reason?: AuthExpiryReason
}

export function LoginForm({ redirectPath = "/dashboard", reason }: LoginFormProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentials>({
    resolver: zodResolver(loginCredentialsSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  async function onSubmit(values: LoginCredentials) {
    setServerError(null)

    try {
      const session = await loginWithCredentials(values)
      // Batalkan request aktif & hapus cache akun sebelumnya sebelum berpindah halaman.
      await queryClient.cancelQueries()
      queryClient.clear()
      toast.success(`Selamat datang, ${session.user.name}`)
      router.replace(sanitizeRedirectPath(redirectPath, "/dashboard"))
      router.refresh()
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message)
      } else {
        setServerError("Gagal melakukan login. Silakan coba lagi.")
      }
    }
  }

  return (
    <Card className="w-full max-w-md border-border/80 shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl font-semibold tracking-tight">Masuk ke EmpTrack</CardTitle>
        <CardDescription>
          Gunakan email dan password akun perusahaan Anda untuk melanjutkan.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {reason && !serverError ? (
            <div
              role="status"
              data-testid="auth-expiry-banner"
              className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning-foreground dark:text-warning"
            >
              <ClockAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{AUTH_EXPIRY_MESSAGES[reason]}</span>
            </div>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <div className="relative">
              <MailIcon
                className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="nama@emptrack.test"
                className="pl-9"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </div>
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <div className="relative">
              <LockIcon
                className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="pl-9"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </div>
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2Icon className="mr-2 size-4 animate-spin" aria-hidden="true" />
                Memproses...
              </>
            ) : (
              "Masuk"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
