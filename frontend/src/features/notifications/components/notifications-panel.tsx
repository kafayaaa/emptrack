"use client"

import * as React from "react"
import Link from "next/link"
import { Bell, CheckCheck, CircleAlert, ExternalLink, Inbox, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../hooks/use-notifications"
import { getSafeNotificationActionUrl, type NotificationItem } from "../schema/notification.schema"

function formatNotificationTime(value?: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

export interface NotificationsPanelProps {
  compact?: boolean
  onNavigate?: () => void
}

export function NotificationsPanel({ compact = false, onNavigate }: NotificationsPanelProps) {
  const [unreadOnly, setUnreadOnly] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const pageSize = compact ? 10 : 20

  const { data, isLoading, isError, error, refetch, isFetching } = useNotifications({
    page,
    pageSize,
    unreadOnly,
  })
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const items = data?.data ?? []
  const meta = data?.meta
  const unreadCount = meta?.unreadCount ?? 0

  async function handleMarkRead(item: NotificationItem) {
    if (item.readAt || markRead.isPending) return
    try {
      await markRead.mutateAsync(item.id)
    } catch {
      toast.error("Gagal menandai notifikasi sebagai dibaca.")
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markAllRead.isPending) return
    try {
      await markAllRead.mutateAsync()
      toast.success("Semua notifikasi ditandai sudah dibaca.")
    } catch {
      toast.error("Gagal menandai semua notifikasi sebagai dibaca.")
    }
  }

  const listContent = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={!unreadOnly ? "secondary" : "ghost"}
            size="xs"
            onClick={() => {
              setUnreadOnly(false)
              setPage(1)
            }}
          >
            Semua
          </Button>
          <Button
            type="button"
            variant={unreadOnly ? "secondary" : "ghost"}
            size="xs"
            onClick={() => {
              setUnreadOnly(true)
              setPage(1)
            }}
          >
            Belum dibaca
            {unreadCount > 0 && (
              <Badge variant="default" className="ml-1 px-1.5 py-0 text-[10px] leading-4">
                {unreadCount > 99 ? "99+" : unreadCount}
              </Badge>
            )}
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={handleMarkAllRead}
          data-testid="btn-mark-all-notifications-read"
          className="gap-1.5"
        >
          <CheckCheck className="size-3.5" aria-hidden="true" />
          Tandai semua dibaca
        </Button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" data-testid="notifications-loading">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border border-border/60 p-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-2 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center text-xs"
          data-testid="notifications-error"
        >
          <CircleAlert className="size-5 text-destructive" aria-hidden="true" />
          <p className="font-medium text-destructive">Gagal memuat notifikasi</p>
          <p className="text-muted-foreground">{error?.message ?? "Terjadi kesalahan sistem."}</p>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="mt-1 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Coba Lagi
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 p-8 text-center"
          data-testid="notifications-empty"
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Inbox className="size-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {unreadOnly ? "Tidak ada notifikasi belum dibaca" : "Belum ada notifikasi"}
          </p>
          <p className="text-xs text-muted-foreground">
            Pembaruan pengajuan approval dan aktivitas akun Anda akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2" data-testid="notifications-list">
          {items.map((item) => {
            const isUnread = !item.readAt
            const safeUrl = getSafeNotificationActionUrl(item.data.actionUrl)
            const title =
              typeof item.data.title === "string" && item.data.title.trim().length > 0
                ? item.data.title
                : "Notifikasi Sistem"
            const message =
              typeof item.data.message === "string" && item.data.message.trim().length > 0
                ? item.data.message
                : ""

            return (
              <div
                key={item.id}
                data-testid={`notification-item-${item.id}`}
                data-unread={String(isUnread)}
                className={`rounded-lg border p-3 transition-colors ${
                  isUnread
                    ? "border-primary/30 bg-primary/5"
                    : "border-border/60 bg-background hover:bg-muted/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        isUnread ? "bg-primary" : "bg-transparent"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-medium text-foreground">{title}</p>
                      {message && (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {message}
                        </p>
                      )}
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {formatNotificationTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                  {isUnread && (
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      Baru
                    </Badge>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                  {isUnread && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={markRead.isPending}
                      onClick={() => void handleMarkRead(item)}
                    >
                      Tandai dibaca
                    </Button>
                  )}
                  {safeUrl && (
                    <Link
                      href={safeUrl}
                      onClick={() => {
                        if (isUnread) {
                          void markRead.mutateAsync(item.id).catch(() => undefined)
                        }
                        onNavigate?.()
                      }}
                    >
                      <Button type="button" variant="outline" size="xs" className="gap-1">
                        <span>Lihat Detail</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!compact && meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
          <span>
            Halaman {meta.page} dari {meta.totalPages} ({meta.total} notifikasi)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  )

  if (compact) {
    return listContent
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bell className="size-4" aria-hidden="true" />
          </div>
          <div>
            <CardTitle as="h1" className="text-lg">
              Notifikasi
            </CardTitle>
            <CardDescription>
              Riwayat notifikasi approval dan pembaruan penting akun Anda
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>{listContent}</CardContent>
    </Card>
  )
}
