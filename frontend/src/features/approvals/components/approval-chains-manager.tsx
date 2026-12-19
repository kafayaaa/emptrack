"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ApiError } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  useApprovalChains,
  useCreateApprovalChain,
  useDeleteApprovalChain,
  useReorderApprovalChains,
  useUpdateApprovalChain,
} from "../hooks"
import {
  APPROVAL_REQUEST_TYPES,
  APPROVAL_REQUEST_TYPE_LABELS,
  APPROVAL_ROLE_OPTIONS,
  POSITION_LEVEL_LABELS,
  approvalChainFormSchema,
} from "../schema/approval.schema"
import type { ApprovalChain, ApprovalRequestType } from "../types"

const NONE_OPTION = "__NONE__"

function extractFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") return {}
  const envelope = error.data as { error?: { details?: Record<string, unknown> } }
  const details = envelope.error?.details
  if (!details || typeof details !== "object") return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(details)) {
    if (typeof v === "string" && v.trim()) out[k] = v.trim()
    else if (Array.isArray(v) && typeof v[0] === "string" && v[0].trim()) out[k] = v[0].trim()
  }
  return out
}

export function ApprovalChainsManager() {
  const [selectedType, setSelectedType] = React.useState<ApprovalRequestType>("asset_assignment")
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingChain, setEditingChain] = React.useState<ApprovalChain | null>(null)
  const [deletingChain, setDeletingChain] = React.useState<ApprovalChain | null>(null)
  const [draggedId, setDraggedId] = React.useState<string | null>(null)

  // Form state
  const [name, setName] = React.useState("")
  const [requiredRole, setRequiredRole] = React.useState<string>(NONE_OPTION)
  const [requiredPositionLevel, setRequiredPositionLevel] = React.useState<string>(NONE_OPTION)
  const [stepOrder, setStepOrder] = React.useState("")
  const [isActive, setIsActive] = React.useState(true)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [formError, setFormError] = React.useState<string | null>(null)

  const { data, isLoading, isFetching, isError, error, refetch } = useApprovalChains({
    requestType: selectedType,
  })
  const { mutateAsync: createChain, isPending: isCreating } = useCreateApprovalChain({
    suppressErrorToast: true,
  })
  const { mutateAsync: updateChain, isPending: isUpdating } = useUpdateApprovalChain({
    suppressErrorToast: true,
  })
  const { mutateAsync: deleteChain, isPending: isDeleting } = useDeleteApprovalChain()
  const { mutateAsync: reorderChains, isPending: isReordering } = useReorderApprovalChains()

  const steps = React.useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => a.stepOrder - b.stepOrder),
    [data?.data],
  )
  const isMutating = isCreating || isUpdating || isDeleting || isReordering

  const openCreateDialog = () => {
    setEditingChain(null)
    setName("")
    setRequiredRole(NONE_OPTION)
    setRequiredPositionLevel(NONE_OPTION)
    setStepOrder("")
    setIsActive(true)
    setFieldErrors({})
    setFormError(null)
    setDialogOpen(true)
  }

  const openEditDialog = (chain: ApprovalChain) => {
    setEditingChain(chain)
    setName(chain.name)
    setRequiredRole(chain.requiredRole ?? NONE_OPTION)
    setRequiredPositionLevel(
      chain.requiredPositionLevel != null ? String(chain.requiredPositionLevel) : NONE_OPTION,
    )
    setStepOrder(String(chain.stepOrder))
    setIsActive(chain.isActive)
    setFieldErrors({})
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isCreating || isUpdating) return
    setFieldErrors({})
    setFormError(null)

    const parsed = approvalChainFormSchema.safeParse({
      name,
      requestType: editingChain?.requestType ?? selectedType,
      stepOrder: stepOrder.trim() === "" ? null : Number(stepOrder),
      requiredRole: requiredRole === NONE_OPTION ? null : requiredRole,
      requiredPositionLevel:
        requiredPositionLevel === NONE_OPTION ? null : Number(requiredPositionLevel),
      isActive,
    })

    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors
      const mapped: Record<string, string> = {}
      for (const [k, v] of Object.entries(flattened)) {
        if (v?.[0]) mapped[k] = v[0]
      }
      setFieldErrors(mapped)
      return
    }

    try {
      if (editingChain) {
        await updateChain({
          id: editingChain.id,
          data: {
            name: parsed.data.name,
            requestType: parsed.data.requestType,
            ...(parsed.data.stepOrder != null ? { stepOrder: parsed.data.stepOrder } : {}),
            requiredRole: parsed.data.requiredRole ?? null,
            requiredPositionLevel: parsed.data.requiredPositionLevel ?? null,
            isActive: parsed.data.isActive,
          },
        })
      } else {
        await createChain(parsed.data)
      }
      setDialogOpen(false)
    } catch (err) {
      const serverErrs = extractFieldErrors(err)
      if (Object.keys(serverErrs).length > 0) setFieldErrors(serverErrs)
      const message =
        err instanceof Error ? err.message : "Gagal menyimpan konfigurasi rantai approval."
      setFormError(message)
      toast.error("Gagal Menyimpan Langkah", { description: message })
    }
  }

  const commitReorder = async (nextOrderedSteps: ApprovalChain[]) => {
    const orderedIds = nextOrderedSteps.map((item) => Number(item.id))
    await reorderChains({
      requestType: selectedType,
      orderedIds,
    })
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= steps.length || isMutating) return
    const next = [...steps]
    const [moved] = next.splice(index, 1)
    if (!moved) return
    next.splice(targetIndex, 0, moved)
    await commitReorder(next)
  }

  const handleDrop = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || isMutating) {
      setDraggedId(null)
      return
    }
    const fromIndex = steps.findIndex((s) => s.id === draggedId)
    const toIndex = steps.findIndex((s) => s.id === targetId)
    setDraggedId(null)
    if (fromIndex === -1 || toIndex === -1) return

    const next = [...steps]
    const [moved] = next.splice(fromIndex, 1)
    if (!moved) return
    next.splice(toIndex, 0, moved)
    await commitReorder(next)
  }

  const handleToggleActive = async (chain: ApprovalChain) => {
    if (isMutating) return
    await updateChain({
      id: chain.id,
      data: { isActive: !chain.isActive },
    })
  }

  const handleConfirmDelete = async () => {
    if (!deletingChain || isDeleting) return
    await deleteChain(deletingChain.id)
    setDeletingChain(null)
  }

  return (
    <div className="flex flex-col gap-5" data-testid="approval-chains-manager">
      <nav aria-label="Back navigation">
        <Link href="/approvals">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali ke Approvals</span>
          </Button>
        </Link>
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Approval Chains</h1>
          <p className="text-sm text-muted-foreground">
            Atur urutan, peran, dan level posisi yang harus menyetujui setiap jenis pengajuan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
          <Button
            size="sm"
            onClick={openCreateDialog}
            className="gap-1.5"
            data-testid="add-chain-step-button"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Tambah Langkah</span>
          </Button>
        </div>
      </div>

      {/* Request Type Selector Tabs */}
      <Tabs
        value={selectedType}
        onValueChange={(value) => {
          if (value) setSelectedType(value as ApprovalRequestType)
        }}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1">
          {APPROVAL_REQUEST_TYPES.map((type) => (
            <TabsTrigger
              key={type}
              value={type}
              className="px-3 py-1.5 text-xs sm:text-sm"
              data-testid={`chain-type-tab-${type}`}
            >
              {APPROVAL_REQUEST_TYPE_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Ordered Steps List */}
      <Card className="p-4 shadow-2xs sm:p-5">
        <CardHeader className="border-b border-border/60 p-0 pb-3">
          <CardTitle as="h2" className="text-sm font-semibold text-foreground">
            Rantai Persetujuan: {APPROVAL_REQUEST_TYPE_LABELS[selectedType]}
          </CardTitle>
          <CardDescription className="text-xs">
            Seret kartu atau gunakan tombol Naik/Turun untuk mengubah urutan langkah approval secara
            atomik.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0 pt-4">
          {isLoading ? (
            <div className="space-y-3" data-testid="chains-loading-skeleton">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <div role="alert" className="flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-sm text-destructive">
                {error?.message || "Gagal memuat rantai approval."}
              </p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : steps.length === 0 ? (
            <div
              data-testid="chains-empty-state"
              className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-10 text-center"
            >
              <p className="text-sm font-medium text-foreground">
                Belum ada langkah approval untuk {APPROVAL_REQUEST_TYPE_LABELS[selectedType]}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Tambahkan minimal satu langkah aktif agar user dapat mengajukan permintaan tipe ini.
              </p>
              <Button size="sm" onClick={openCreateDialog} className="mt-2 gap-1.5">
                <Plus className="size-4" />
                <span>Tambah Langkah Pertama</span>
              </Button>
            </div>
          ) : (
            <ol className="space-y-2.5" data-testid="chains-step-list">
              {steps.map((step, index) => (
                <li
                  key={step.id}
                  draggable={!isMutating}
                  onDragStart={() => setDraggedId(step.id)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => void handleDrop(step.id)}
                  onDragEnd={() => setDraggedId(null)}
                  data-testid={`chain-step-item-${step.id}`}
                  className={cn(
                    "flex flex-col gap-3 rounded-lg border border-border bg-card p-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    !step.isActive && "bg-muted/40 opacity-80",
                    draggedId === step.id && "border-primary/50 bg-primary/5",
                  )}
                >
                  <div className="flex items-start gap-3 sm:items-center">
                    <span
                      className="mt-0.5 cursor-grab text-muted-foreground sm:mt-0"
                      aria-hidden="true"
                    >
                      <GripVertical className="size-4" />
                    </span>

                    <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {step.stepOrder}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">{step.name}</p>
                        <Badge
                          variant={step.isActive ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {step.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {step.requiredRole && <span>Role: {step.requiredRole}</span>}
                        {step.requiredRole && step.requiredPositionLevel != null && <span>•</span>}
                        {step.requiredPositionLevel != null && (
                          <span>
                            {POSITION_LEVEL_LABELS[step.requiredPositionLevel] ??
                              `Level >= ${step.requiredPositionLevel}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={index === 0 || isMutating}
                      onClick={() => void handleMove(index, -1)}
                      aria-label={`Pindahkan ${step.name} ke atas`}
                      data-testid={`chain-move-up-${step.id}`}
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={index === steps.length - 1 || isMutating}
                      onClick={() => void handleMove(index, 1)}
                      aria-label={`Pindahkan ${step.name} ke bawah`}
                      data-testid={`chain-move-down-${step.id}`}
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isMutating}
                      onClick={() => void handleToggleActive(step)}
                      data-testid={`chain-toggle-active-${step.id}`}
                    >
                      {step.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={isMutating}
                      onClick={() => openEditDialog(step)}
                      aria-label={`Edit ${step.name}`}
                      data-testid={`chain-edit-${step.id}`}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={isMutating}
                      onClick={() => setDeletingChain(step)}
                      aria-label={`Hapus ${step.name}`}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      data-testid={`chain-delete-${step.id}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(next) => !isCreating && !isUpdating && setDialogOpen(next)}
      >
        <DialogContent className="sm:max-w-md" data-testid="chain-step-dialog">
          <DialogHeader>
            <DialogTitle>
              {editingChain ? "Edit Langkah Approval" : "Tambah Langkah Approval"}
            </DialogTitle>
            <DialogDescription>
              Konfigurasi untuk <strong>{APPROVAL_REQUEST_TYPE_LABELS[selectedType]}</strong>. Pilih
              minimal Required Role atau Required Position Level.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-1" noValidate>
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="chain-name-input">
                Nama Langkah <span className="text-destructive">*</span>
              </Label>
              <Input
                id="chain-name-input"
                placeholder="misal: Manager Approval"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, name: "" }))
                }}
                disabled={isCreating || isUpdating}
                data-testid="chain-name-input"
              />
              {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chain-role-select">Required Role</Label>
              <Select
                value={requiredRole}
                onValueChange={(value) => {
                  if (value) {
                    setRequiredRole(value)
                    setFieldErrors((prev) => ({ ...prev, requiredRole: "" }))
                  }
                }}
              >
                <SelectTrigger
                  id="chain-role-select"
                  className="w-full"
                  data-testid="chain-role-select"
                >
                  <SelectValue>
                    {requiredRole === NONE_OPTION ? "Tidak ditentukan" : requiredRole}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_OPTION}>Tidak ditentukan</SelectItem>
                  {APPROVAL_ROLE_OPTIONS.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.requiredRole && (
                <p className="text-xs text-destructive">{fieldErrors.requiredRole}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chain-level-select">Required Position Level</Label>
              <Select
                value={requiredPositionLevel}
                onValueChange={(value) => {
                  if (value) {
                    setRequiredPositionLevel(value)
                    setFieldErrors((prev) => ({ ...prev, requiredPositionLevel: "" }))
                  }
                }}
              >
                <SelectTrigger
                  id="chain-level-select"
                  className="w-full"
                  data-testid="chain-level-select"
                >
                  <SelectValue>
                    {requiredPositionLevel === NONE_OPTION
                      ? "Tidak ditentukan"
                      : (POSITION_LEVEL_LABELS[Number(requiredPositionLevel)] ??
                        `Level ${requiredPositionLevel}`)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_OPTION}>Tidak ditentukan</SelectItem>
                  {[1, 2, 3, 4].map((level) => (
                    <SelectItem key={level} value={String(level)}>
                      {POSITION_LEVEL_LABELS[level]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.requiredPositionLevel && (
                <p className="text-xs text-destructive">{fieldErrors.requiredPositionLevel}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chain-step-order-input">Urutan Langkah (Opsional)</Label>
              <Input
                id="chain-step-order-input"
                type="number"
                min={1}
                max={50}
                placeholder="Kosongkan untuk menambah di akhir"
                value={stepOrder}
                onChange={(e) => setStepOrder(e.target.value)}
                disabled={isCreating || isUpdating}
              />
              {fieldErrors.stepOrder && (
                <p className="text-xs text-destructive">{fieldErrors.stepOrder}</p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={isActive}
                onCheckedChange={(checked) => setIsActive(checked === true)}
                disabled={isCreating || isUpdating}
                data-testid="chain-active-checkbox"
              />
              <span>Langkah aktif untuk pengajuan baru</span>
            </label>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isCreating || isUpdating}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isCreating || isUpdating}
                className="gap-1.5"
                data-testid="save-chain-step-button"
              >
                {(isCreating || isUpdating) && <Loader2 className="size-4 animate-spin" />}
                <span>{editingChain ? "Simpan Perubahan" : "Tambah Langkah"}</span>
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deletingChain)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingChain(null)
        }}
      >
        <AlertDialogContent data-testid="delete-chain-step-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Langkah Approval?</AlertDialogTitle>
            <AlertDialogDescription>
              Langkah <strong>{deletingChain?.name}</strong> akan dihapus dan urutan langkah tersisa
              akan dirapatkan otomatis.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault()
                void handleConfirmDelete()
              }}
              className="text-destructive-foreground bg-destructive hover:bg-destructive/90"
              data-testid="confirm-delete-chain-step-button"
            >
              {isDeleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
