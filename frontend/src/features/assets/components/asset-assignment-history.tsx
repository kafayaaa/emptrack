"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRightLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth"
import { usePrefetchEmployee } from "@/features/employees/hooks"
import { useAssetHistory } from "../hooks/use-asset-history"
import type { AssetAssignment } from "../types"

const HISTORY_PAGE_SIZE = 10

export interface AssetAssignmentHistoryProps {
  assetId: string
  className?: string
}

function formatHistoryDateTime(value?: string | null): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat("id-ID", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

function AssetAssignmentHistorySkeleton() {
  return (
    <div data-testid="asset-history-skeleton" className="space-y-4">
      {[0, 1].map((idx) => (
        <div key={idx} className="flex gap-3">
          <Skeleton className="mt-1 size-7 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2 rounded-lg border border-border/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-52" />
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
        </div>
      ))}
    </div>
  )
}

interface TimelineItemProps {
  entry: AssetAssignment
  isLast: boolean
  isEmployeeSelfScoped: boolean
  currentEmployeeId?: string | null
  onPrefetchEmployee: (employeeId: string) => void
}

function AssetAssignmentTimelineItem({
  entry,
  isLast,
  isEmployeeSelfScoped,
  currentEmployeeId,
  onPrefetchEmployee,
}: TimelineItemProps) {
  const isActive = !entry.returnedAt
  const canLinkEmployee = !isEmployeeSelfScoped || currentEmployeeId === entry.employeeId
  const emp = entry.employeeSnapshot
  const ast = entry.assetSnapshot
  const actor = entry.assignedBySnapshot
  const showNotes = !isEmployeeSelfScoped && (Boolean(entry.notes) || Boolean(entry.returnNotes))

  return (
    <li
      data-testid={`asset-history-item-${entry.id}`}
      className="relative flex gap-3 pb-5 last:pb-0 sm:gap-4"
    >
      {/* Connector line */}
      {!isLast && (
        <span aria-hidden="true" className="absolute top-8 bottom-0 left-3.5 w-px bg-border" />
      )}

      {/* Timeline icon node */}
      <div
        className={cn(
          "relative z-10 mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border",
          isActive
            ? "border-primary/40 bg-primary/10 text-primary"
            : "border-border bg-muted text-muted-foreground",
        )}
      >
        <ArrowRightLeft className="size-3.5" aria-hidden="true" />
      </div>

      {/* Entry card */}
      <article className="min-w-0 flex-1 rounded-lg border border-border/70 bg-card p-3.5 shadow-2xs sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
              <User className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              {canLinkEmployee ? (
                <Link
                  href={`/employees/${entry.employeeId}`}
                  onMouseEnter={() => onPrefetchEmployee(entry.employeeId)}
                  onFocus={() => onPrefetchEmployee(entry.employeeId)}
                  className="truncate transition-colors hover:text-primary hover:underline"
                >
                  {emp.fullName}
                </Link>
              ) : (
                <span className="truncate">{emp.fullName}</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono font-medium text-foreground/80">{emp.employeeNumber}</span>
              {" • "}
              <span>{emp.department}</span>
              {" • "}
              <span>{emp.position}</span>
            </p>
            {emp.email && (
              <p className="text-[11px] break-all text-muted-foreground">{emp.email}</p>
            )}
          </div>

          <Badge
            variant={isActive ? "default" : "secondary"}
            data-testid={`asset-history-status-${entry.id}`}
          >
            {isActive ? "Aktif Digunakan" : "Dikembalikan"}
          </Badge>
        </div>

        {/* Timestamps */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Ditugaskan:</span>
            <time dateTime={entry.assignedAt} className="font-medium text-foreground">
              {formatHistoryDateTime(entry.assignedAt)}
            </time>
          </span>
          {entry.returnedAt ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Dikembalikan:</span>
              <time dateTime={entry.returnedAt} className="font-medium text-foreground">
                {formatHistoryDateTime(entry.returnedAt)}
              </time>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-primary">
              <Clock className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Masih dalam penguasaan karyawan</span>
            </span>
          )}
        </div>

        {/* Immutable JSONB snapshots */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-border/50 bg-muted/30 px-2.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <Package className="size-3 text-muted-foreground" aria-hidden="true" />
              <span>Snapshot Aset</span>
            </div>
            <p className="mt-1 font-medium text-foreground/90">{ast.name}</p>
            <p className="text-muted-foreground">
              <span className="font-mono">{ast.assetTag}</span>
              {" • "}
              {ast.category}
              {" • "}
              {ast.model}
            </p>
            <p className="font-mono text-muted-foreground">SN: {ast.serialNumber}</p>
          </div>

          <div className="rounded-md border border-border/50 bg-muted/30 px-2.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <ShieldCheck className="size-3 text-muted-foreground" aria-hidden="true" />
              <span>Dicatat Oleh</span>
            </div>
            {actor ? (
              <>
                <p className="mt-1 font-medium text-foreground/90">{actor.name}</p>
                {actor.email && <p className="break-all text-muted-foreground">{actor.email}</p>}
              </>
            ) : (
              <p className="mt-1 text-muted-foreground italic">Sistem / data awal</p>
            )}
          </div>
        </div>

        {/* Checkout & Return Notes */}
        {showNotes && (
          <div className="mt-3 space-y-2 border-t border-border/50 pt-2.5 text-xs">
            {entry.notes && (
              <div
                className="flex items-start gap-2"
                data-testid={`asset-history-notes-${entry.id}`}
              >
                <MessageSquare
                  className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <span className="font-medium text-foreground">Catatan Serah Terima: </span>
                  <span className="break-words text-muted-foreground">{entry.notes}</span>
                </div>
              </div>
            )}
            {entry.returnNotes && (
              <div
                className="flex items-start gap-2"
                data-testid={`asset-history-return-notes-${entry.id}`}
              >
                <MessageSquare
                  className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <span className="font-medium text-foreground">Catatan Pengembalian: </span>
                  <span className="break-words text-muted-foreground">{entry.returnNotes}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </article>
    </li>
  )
}

/**
 * Komponen timeline riwayat penugasan aset dengan snapshot JSONB immutable (EMPTRACK-194).
 */
export function AssetAssignmentHistory({ assetId, className }: AssetAssignmentHistoryProps) {
  const { user, isEmployeeSelfScoped } = useAuth()
  const { prefetchEmployee } = usePrefetchEmployee()
  const [page, setPage] = React.useState(1)

  const { data, isLoading, isFetching, isError, error, refetch } = useAssetHistory(assetId, {
    page,
    pageSize: HISTORY_PAGE_SIZE,
  })

  const entries = data?.data ?? []
  const meta = data?.meta

  return (
    <Card
      data-testid="asset-assignment-history"
      className={cn("flex flex-col gap-4 p-4 shadow-2xs sm:p-5", className)}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border/60 p-0 pb-3">
        <div className="flex items-center gap-2">
          <History className="size-4 text-primary" aria-hidden="true" />
          <div>
            <CardTitle as="h2" className="text-sm font-semibold text-foreground">
              Riwayat Penugasan (Assignment History)
            </CardTitle>
            <CardDescription className="text-xs">
              Jejak audit immutable serah terima dan pengembalian perangkat (snapshot JSONB)
            </CardDescription>
          </div>
        </div>
        {meta && (
          <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
            {meta.total} entri
          </Badge>
        )}
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <AssetAssignmentHistorySkeleton />
        ) : isError ? (
          <div
            role="alert"
            data-testid="asset-history-error"
            className="flex flex-col items-center justify-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-6 text-center"
          >
            <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">Gagal Memuat Riwayat Penugasan</p>
            <p className="max-w-md text-xs text-muted-foreground">
              {error?.message || "Terjadi kesalahan saat mengambil riwayat penugasan aset."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1 gap-1.5"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw
                className={cn("size-3.5", isFetching && "animate-spin")}
                aria-hidden="true"
              />
              <span>Coba Lagi</span>
            </Button>
          </div>
        ) : entries.length === 0 ? (
          <div
            data-testid="asset-history-empty"
            className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 p-8 text-center"
          >
            <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <History className="size-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-foreground">Belum Ada Riwayat Penugasan</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Setiap proses penugasan maupun pengembalian aset akan tercatat permanen di sini
              beserta snapshot data karyawan, aset, dan pencatat.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <ol aria-label="Timeline riwayat penugasan aset" className="list-none p-0">
              {entries.map((entry, index) => (
                <AssetAssignmentTimelineItem
                  key={entry.id}
                  entry={entry}
                  isLast={index === entries.length - 1}
                  isEmployeeSelfScoped={isEmployeeSelfScoped}
                  currentEmployeeId={user.employeeId}
                  onPrefetchEmployee={prefetchEmployee}
                />
              ))}
            </ol>

            {meta && meta.totalPages > 1 && (
              <div
                data-testid="asset-history-pagination"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground"
              >
                <span>
                  Halaman <span className="font-medium text-foreground">{meta.page}</span> dari{" "}
                  <span className="font-medium text-foreground">{meta.totalPages}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={page >= meta.totalPages || isFetching}
                    onClick={() => setPage((prev) => Math.min(meta.totalPages, prev + 1))}
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
