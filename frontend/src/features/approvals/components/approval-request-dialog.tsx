"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, Check, Loader2, Plus, RefreshCw, Search, Send, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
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
import { useAssets } from "@/features/assets/hooks/use-assets"
import type { Asset } from "@/features/assets/types"
import { PERMISSIONS, useAuth } from "@/features/auth"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import type { Employee } from "@/features/employees/types"
import { useControllableState } from "@/hooks/use-controllable-state"
import { useDebounce } from "@/hooks/use-debounce"
import { ApiError } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { useSubmitApproval } from "../hooks/use-submit-approval"
import {
  APPROVAL_REQUEST_TYPES,
  APPROVAL_REQUEST_TYPE_LABELS,
  LEAVE_TYPE_OPTIONS,
  submitApprovalRequestSchema,
} from "../schema/approval.schema"
import type { ApprovalRequest, ApprovalRequestType } from "../types"

export interface ApprovalTargetAssetPreset {
  id: string
  name: string
  assetTag: string
  category?: string
}

export interface ApprovalRequesterPreset {
  id: string
  fullName: string
  employeeNumber: string
  department?: string
  position?: string
}

export interface ApprovalRequestDialogProps {
  defaultRequestType?: ApprovalRequestType
  allowedRequestTypes?: readonly ApprovalRequestType[]
  lockedRequestType?: boolean
  defaultTargetAsset?: ApprovalTargetAssetPreset
  defaultRequesterEmployee?: ApprovalRequesterPreset
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: (created: ApprovalRequest) => void
  title?: string
  description?: string
}

function extractFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") {
    return {}
  }
  const envelope = error.data as { error?: { details?: Record<string, unknown> } }
  const details = envelope.error?.details
  if (!details || typeof details !== "object") {
    return {}
  }

  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(details)) {
    if (typeof value === "string" && value.trim()) {
      out[key] = value.trim()
    } else if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
      out[key] = value[0].trim()
    }
  }
  return out
}

export function ApprovalRequestDialog({
  defaultRequestType,
  allowedRequestTypes,
  lockedRequestType = false,
  defaultTargetAsset,
  defaultRequesterEmployee,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  onSuccess,
  title = "Ajukan Permintaan Approval",
  description = "Pengajuan akan dikirim mengikuti rantai approval aktif untuk tipe yang dipilih.",
}: ApprovalRequestDialogProps) {
  const router = useRouter()
  const { user, hasPermission } = useAuth()
  const canCreate = hasPermission(PERMISSIONS.approvalsCreate)
  const canSubmitOnBehalf = hasPermission(PERMISSIONS.approvalsManage)

  const typeOptions = React.useMemo(
    () => allowedRequestTypes ?? APPROVAL_REQUEST_TYPES,
    [allowedRequestTypes],
  )
  const initialType: ApprovalRequestType = defaultRequestType ?? typeOptions[0] ?? "leave"

  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const [requestType, setRequestType] = React.useState<ApprovalRequestType>(initialType)
  const [selectedAsset, setSelectedAsset] = React.useState<ApprovalTargetAssetPreset | null>(
    defaultTargetAsset ?? null,
  )
  const [assetSearch, setAssetSearch] = React.useState("")
  const debouncedAssetSearch = useDebounce(assetSearch.trim(), 300)

  const [selectedRequester, setSelectedRequester] = React.useState<ApprovalRequesterPreset | null>(
    defaultRequesterEmployee ?? null,
  )
  const [requesterSearch, setRequesterSearch] = React.useState("")
  const debouncedRequesterSearch = useDebounce(requesterSearch.trim(), 300)

  // Structured details per request type
  const [leaveType, setLeaveType] = React.useState("annual")
  const [startDate, setStartDate] = React.useState("")
  const [endDate, setEndDate] = React.useState("")
  const [proposedPosition, setProposedPosition] = React.useState("")
  const [effectiveDate, setEffectiveDate] = React.useState("")
  const [itemName, setItemName] = React.useState("")
  const [quantity, setQuantity] = React.useState("1")
  const [estimatedCost, setEstimatedCost] = React.useState("")
  const [itemCategory, setItemCategory] = React.useState("")

  const [reason, setReason] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [formError, setFormError] = React.useState<string | null>(null)

  const resetForm = React.useCallback(() => {
    setRequestType(initialType)
    setSelectedAsset(defaultTargetAsset ?? null)
    setAssetSearch("")
    setSelectedRequester(defaultRequesterEmployee ?? null)
    setRequesterSearch("")
    setLeaveType("annual")
    setStartDate("")
    setEndDate("")
    setProposedPosition("")
    setEffectiveDate("")
    setItemName("")
    setQuantity("1")
    setEstimatedCost("")
    setItemCategory("")
    setReason("")
    setNotes("")
    setFieldErrors({})
    setFormError(null)
  }, [defaultRequesterEmployee, defaultTargetAsset, initialType])

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        resetForm()
      }
      setIsOpen(nextOpen)
    },
    [resetForm, setIsOpen],
  )

  const needsAssetTarget = requestType === "asset_assignment" || requestType === "asset_return"
  const assetStatusFilter = requestType === "asset_assignment" ? "available" : "assigned"

  const {
    data: assetsData,
    isLoading: isLoadingAssets,
    isError: isAssetsError,
    refetch: refetchAssets,
  } = useAssets(
    {
      page: 1,
      pageSize: 20,
      status: assetStatusFilter,
      ...(debouncedAssetSearch ? { search: debouncedAssetSearch } : {}),
    },
    { enabled: isOpen && needsAssetTarget && !defaultTargetAsset },
  )

  const {
    data: employeesData,
    isLoading: isLoadingEmployees,
    isError: isEmployeesError,
    refetch: refetchEmployees,
  } = useEmployees(
    {
      page: 1,
      pageSize: 20,
      status: "active",
      ...(debouncedRequesterSearch ? { search: debouncedRequesterSearch } : {}),
    },
    { enabled: isOpen && canSubmitOnBehalf && !defaultRequesterEmployee },
  )

  const { mutateAsync, isPending } = useSubmitApproval({
    suppressErrorToast: true,
    onSuccess: (created) => {
      toast.success(
        `Pengajuan ${APPROVAL_REQUEST_TYPE_LABELS[created.requestType]} #${created.id} terkirim`,
        {
          action: {
            label: "Lihat Detail",
            onClick: () => router.push(`/approvals/${created.id}`),
          },
        },
      )
      setIsOpen(false)
      onSuccess?.(created)
    },
  })

  if (!canCreate) {
    return null
  }

  const assets = assetsData?.data ?? []
  const employees = employeesData?.data ?? []
  const mustPickRequester = !user.employeeId && !defaultRequesterEmployee

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isPending) return

    setFieldErrors({})
    setFormError(null)

    const nextErrors: Record<string, string> = {}
    const detailsPayload: Record<string, unknown> = {}

    if (requestType === "leave") {
      if (!startDate) nextErrors.startDate = "Tanggal mulai cuti wajib diisi."
      if (!endDate) nextErrors.endDate = "Tanggal selesai cuti wajib diisi."
      if (startDate && endDate && endDate < startDate) {
        nextErrors.endDate = "Tanggal selesai tidak boleh sebelum tanggal mulai."
      }
      detailsPayload.leaveType = leaveType
      if (startDate) detailsPayload.startDate = startDate
      if (endDate) detailsPayload.endDate = endDate
    } else if (requestType === "promotion") {
      if (!proposedPosition.trim()) {
        nextErrors.proposedPosition = "Jabatan yang diusulkan wajib diisi."
      } else {
        detailsPayload.proposedPosition = proposedPosition.trim()
      }
      if (effectiveDate) detailsPayload.effectiveDate = effectiveDate
    } else if (requestType === "equipment_purchase") {
      if (!itemName.trim()) {
        nextErrors.itemName = "Nama perangkat wajib diisi."
      } else {
        detailsPayload.itemName = itemName.trim()
      }
      const parsedQty = Number(quantity)
      if (!Number.isInteger(parsedQty) || parsedQty < 1) {
        nextErrors.quantity = "Jumlah unit minimal 1."
      } else {
        detailsPayload.quantity = parsedQty
      }
      if (estimatedCost.trim()) {
        const parsedCost = Number(estimatedCost)
        if (!Number.isFinite(parsedCost) || parsedCost < 0) {
          nextErrors.estimatedCost = "Estimasi biaya tidak valid."
        } else {
          detailsPayload.estimatedCost = parsedCost
        }
      }
      if (itemCategory.trim()) {
        detailsPayload.category = itemCategory.trim()
      }
    }

    if (mustPickRequester && !selectedRequester) {
      nextErrors.requesterEmployeeId =
        "Akun Anda belum terhubung dengan profil karyawan. Pilih karyawan pemohon terlebih dahulu."
    }

    if (needsAssetTarget && !selectedAsset) {
      nextErrors.targetId = "Pilih aset target untuk pengajuan ini."
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    const effectiveRequesterId = selectedRequester?.id ?? null

    const parsed = submitApprovalRequestSchema.safeParse({
      requestType,
      requesterEmployeeId:
        effectiveRequesterId && effectiveRequesterId !== user.employeeId
          ? effectiveRequesterId
          : null,
      targetId: needsAssetTarget ? (selectedAsset?.id ?? null) : null,
      payload: Object.keys(detailsPayload).length > 0 ? detailsPayload : null,
      reason,
      notes,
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
      await mutateAsync(parsed.data)
    } catch (error) {
      const serverErrors = extractFieldErrors(error)
      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors)
      }
      const message = error instanceof Error ? error.message : "Gagal mengirim pengajuan approval."
      setFormError(message)
      toast.error("Gagal Mengajukan Approval", { description: message })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== undefined ? (
        <DialogTrigger render={trigger as React.ReactElement} />
      ) : (
        <DialogTrigger
          render={
            <Button size="sm" className="gap-1.5" data-testid="new-approval-request-button">
              <Plus className="size-4" aria-hidden="true" />
              <span>Ajukan Approval</span>
            </Button>
          }
        />
      )}

      <DialogContent
        showCloseButton={!isPending}
        data-testid="approval-request-dialog"
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          {formError && (
            <div
              role="alert"
              data-testid="approval-request-form-error"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Tipe Pengajuan */}
          <div className="space-y-1.5">
            <Label htmlFor="approval-request-type">
              Tipe Pengajuan <span className="text-destructive">*</span>
            </Label>
            {lockedRequestType ? (
              <div
                className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm font-medium text-foreground"
                data-testid="approval-request-type-locked"
              >
                {APPROVAL_REQUEST_TYPE_LABELS[requestType]}
              </div>
            ) : (
              <Select
                value={requestType}
                onValueChange={(value) => {
                  if (!value) return
                  const next = value as ApprovalRequestType
                  setRequestType(next)
                  if (!defaultTargetAsset) {
                    setSelectedAsset(null)
                    setAssetSearch("")
                  }
                  setFieldErrors({})
                  setFormError(null)
                }}
              >
                <SelectTrigger
                  id="approval-request-type"
                  className="w-full"
                  data-testid="approval-request-type-select"
                >
                  <SelectValue placeholder="Pilih tipe pengajuan">
                    {APPROVAL_REQUEST_TYPE_LABELS[requestType]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {typeOptions.map((typeOption) => (
                    <SelectItem key={typeOption} value={typeOption}>
                      {APPROVAL_REQUEST_TYPE_LABELS[typeOption]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {fieldErrors.requestType && (
              <p className="text-xs text-destructive">{fieldErrors.requestType}</p>
            )}
          </div>

          {/* Requester (locked preset or optional HR/Admin on-behalf picker) */}
          {defaultRequesterEmployee ? (
            <div className="space-y-1.5">
              <Label>Karyawan Pemohon</Label>
              <div
                data-testid="approval-requester-preset"
                className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs"
              >
                <p className="font-semibold text-foreground">{defaultRequesterEmployee.fullName}</p>
                <p className="text-muted-foreground">
                  <span className="font-mono">{defaultRequesterEmployee.employeeNumber}</span>
                  {defaultRequesterEmployee.department
                    ? ` • ${defaultRequesterEmployee.department}`
                    : ""}
                  {defaultRequesterEmployee.position
                    ? ` • ${defaultRequesterEmployee.position}`
                    : ""}
                </p>
              </div>
              {defaultRequesterEmployee.id !== user.employeeId && (
                <p className="text-[11px] text-muted-foreground">
                  Diajukan atas nama karyawan ini oleh akun Anda.
                </p>
              )}
            </div>
          ) : canSubmitOnBehalf ? (
            <div className="space-y-1.5">
              <Label htmlFor="approval-requester-search">
                Ajukan Atas Nama Karyawan{" "}
                {mustPickRequester ? (
                  <span className="text-destructive">*</span>
                ) : (
                  <span className="font-normal text-muted-foreground">(Opsional)</span>
                )}
              </Label>

              {selectedRequester && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {selectedRequester.fullName}
                    </p>
                    <p className="truncate text-muted-foreground">
                      <span className="font-mono">{selectedRequester.employeeNumber}</span>
                      {selectedRequester.department ? ` • ${selectedRequester.department}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={isPending}
                    onClick={() => setSelectedRequester(null)}
                    aria-label="Hapus pilihan karyawan pemohon"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              )}

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="approval-requester-search"
                  placeholder={
                    mustPickRequester
                      ? "Cari karyawan pemohon..."
                      : "Kosongkan untuk diri sendiri, atau cari karyawan..."
                  }
                  value={requesterSearch}
                  onChange={(e) => setRequesterSearch(e.target.value)}
                  disabled={isPending}
                  className="pl-8"
                  data-testid="approval-requester-search-input"
                />
              </div>

              {(requesterSearch.trim().length > 0 || (mustPickRequester && !selectedRequester)) && (
                <div className="overflow-hidden rounded-lg border border-border bg-popover shadow-xs">
                  {isEmployeesError ? (
                    <div className="flex flex-col items-center gap-2 p-3 text-center text-xs text-destructive">
                      <span>Gagal memuat daftar karyawan.</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => void refetchEmployees()}
                      >
                        <RefreshCw className="mr-1 size-3" /> Coba Lagi
                      </Button>
                    </div>
                  ) : isLoadingEmployees ? (
                    <div className="flex items-center justify-center gap-2 p-3 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> Mencari karyawan...
                    </div>
                  ) : employees.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted-foreground">
                      Tidak ada karyawan aktif ditemukan.
                    </p>
                  ) : (
                    <ul className="max-h-40 overflow-y-auto p-1">
                      {employees.map((emp: Employee) => {
                        const isSelected = selectedRequester?.id === emp.id
                        return (
                          <li key={emp.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRequester({
                                  id: emp.id,
                                  fullName: emp.fullName,
                                  employeeNumber: emp.employeeNumber,
                                  department: emp.department,
                                  position: emp.position,
                                })
                                setRequesterSearch("")
                                setFieldErrors((prev) => ({ ...prev, requesterEmployeeId: "" }))
                              }}
                              className={cn(
                                "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted",
                                isSelected && "bg-primary/10 text-primary",
                              )}
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">
                                  {emp.fullName}
                                </p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  <span className="font-mono">{emp.employeeNumber}</span>
                                  {" • "}
                                  {emp.department}
                                </p>
                              </div>
                              {isSelected && <Check className="size-4 shrink-0 text-primary" />}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}

              {fieldErrors.requesterEmployeeId && (
                <p className="text-xs text-destructive">{fieldErrors.requesterEmployeeId}</p>
              )}
            </div>
          ) : null}

          {/* Target Asset Picker (for asset_assignment & asset_return) */}
          {needsAssetTarget && (
            <div className="space-y-1.5">
              <Label htmlFor="approval-target-asset-search">
                Aset Target ({assetStatusFilter === "available" ? "Available" : "Assigned"}){" "}
                <span className="text-destructive">*</span>
              </Label>

              {selectedAsset && (
                <div
                  data-testid="approval-selected-asset"
                  className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{selectedAsset.name}</p>
                    <p className="truncate text-muted-foreground">
                      <span className="font-mono">{selectedAsset.assetTag}</span>
                      {selectedAsset.category ? ` • ${selectedAsset.category}` : ""}
                    </p>
                  </div>
                  {!defaultTargetAsset && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={isPending}
                      onClick={() => setSelectedAsset(null)}
                      aria-label="Hapus pilihan aset"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              )}

              {!defaultTargetAsset && (
                <>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="approval-target-asset-search"
                      placeholder={
                        requestType === "asset_assignment"
                          ? "Cari aset tersedia (nama / tag / serial)..."
                          : "Cari aset yang sedang ditugaskan..."
                      }
                      value={assetSearch}
                      onChange={(e) => setAssetSearch(e.target.value)}
                      disabled={isPending}
                      className="pl-8"
                      data-testid="approval-asset-search-input"
                    />
                  </div>

                  <div className="overflow-hidden rounded-lg border border-border bg-popover shadow-xs">
                    {isAssetsError ? (
                      <div className="flex flex-col items-center gap-2 p-3 text-center text-xs text-destructive">
                        <span>Gagal memuat daftar aset.</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => void refetchAssets()}
                        >
                          <RefreshCw className="mr-1 size-3" /> Coba Lagi
                        </Button>
                      </div>
                    ) : isLoadingAssets ? (
                      <div className="flex items-center justify-center gap-2 p-3 text-xs text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin" /> Memuat daftar aset...
                      </div>
                    ) : assets.length === 0 ? (
                      <p className="p-3 text-center text-xs text-muted-foreground">
                        Tidak ada aset berstatus {assetStatusFilter} yang cocok.
                      </p>
                    ) : (
                      <ul className="max-h-40 overflow-y-auto p-1">
                        {assets.map((asset: Asset) => {
                          const isSelected = selectedAsset?.id === asset.id
                          return (
                            <li key={asset.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAsset({
                                    id: asset.id,
                                    name: asset.name,
                                    assetTag: asset.assetTag,
                                    category: asset.category,
                                  })
                                  setFieldErrors((prev) => ({ ...prev, targetId: "" }))
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted",
                                  isSelected && "bg-primary/10 text-primary",
                                )}
                                data-testid={`approval-asset-option-${asset.id}`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-foreground">
                                    {asset.name}
                                  </p>
                                  <p className="truncate text-[11px] text-muted-foreground">
                                    <span className="font-mono">{asset.assetTag}</span>
                                    {" • "}
                                    {asset.category}
                                  </p>
                                </div>
                                {isSelected && <Check className="size-4 shrink-0 text-primary" />}
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {fieldErrors.targetId && (
                <p className="text-xs text-destructive">{fieldErrors.targetId}</p>
              )}
            </div>
          )}

          {/* Leave-specific fields */}
          {requestType === "leave" && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3">
              <div className="space-y-1.5">
                <Label htmlFor="approval-leave-type">Jenis Cuti / Izin</Label>
                <Select
                  value={leaveType}
                  onValueChange={(value) => {
                    if (value) setLeaveType(value)
                  }}
                >
                  <SelectTrigger id="approval-leave-type" className="w-full">
                    <SelectValue>
                      {LEAVE_TYPE_OPTIONS.find((opt) => opt.value === leaveType)?.label ??
                        leaveType}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {LEAVE_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="approval-leave-start">
                    Tanggal Mulai <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="approval-leave-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value)
                      setFieldErrors((prev) => ({ ...prev, startDate: "" }))
                    }}
                    disabled={isPending}
                    data-testid="approval-leave-start-input"
                  />
                  {fieldErrors.startDate && (
                    <p className="text-xs text-destructive">{fieldErrors.startDate}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="approval-leave-end">
                    Tanggal Selesai <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="approval-leave-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value)
                      setFieldErrors((prev) => ({ ...prev, endDate: "" }))
                    }}
                    disabled={isPending}
                    data-testid="approval-leave-end-input"
                  />
                  {fieldErrors.endDate && (
                    <p className="text-xs text-destructive">{fieldErrors.endDate}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Promotion-specific fields */}
          {requestType === "promotion" && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3">
              <div className="space-y-1.5">
                <Label htmlFor="approval-proposed-position">
                  Jabatan yang Diusulkan <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="approval-proposed-position"
                  placeholder="misal: Senior Software Engineer"
                  value={proposedPosition}
                  onChange={(e) => {
                    setProposedPosition(e.target.value)
                    setFieldErrors((prev) => ({ ...prev, proposedPosition: "" }))
                  }}
                  disabled={isPending}
                  data-testid="approval-proposed-position-input"
                />
                {fieldErrors.proposedPosition && (
                  <p className="text-xs text-destructive">{fieldErrors.proposedPosition}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="approval-effective-date">Tanggal Efektif (Opsional)</Label>
                <Input
                  id="approval-effective-date"
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          )}

          {/* Equipment purchase-specific fields */}
          {requestType === "equipment_purchase" && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3">
              <div className="space-y-1.5">
                <Label htmlFor="approval-item-name">
                  Nama Perangkat <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="approval-item-name"
                  placeholder="misal: MacBook Pro 14 M4 Pro"
                  value={itemName}
                  onChange={(e) => {
                    setItemName(e.target.value)
                    setFieldErrors((prev) => ({ ...prev, itemName: "" }))
                  }}
                  disabled={isPending}
                  data-testid="approval-item-name-input"
                />
                {fieldErrors.itemName && (
                  <p className="text-xs text-destructive">{fieldErrors.itemName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="approval-quantity">
                    Jumlah Unit <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="approval-quantity"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value)
                      setFieldErrors((prev) => ({ ...prev, quantity: "" }))
                    }}
                    disabled={isPending}
                    data-testid="approval-quantity-input"
                  />
                  {fieldErrors.quantity && (
                    <p className="text-xs text-destructive">{fieldErrors.quantity}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="approval-estimated-cost">Estimasi Biaya (Rp)</Label>
                  <Input
                    id="approval-estimated-cost"
                    type="number"
                    min={0}
                    placeholder="misal: 28000000"
                    value={estimatedCost}
                    onChange={(e) => {
                      setEstimatedCost(e.target.value)
                      setFieldErrors((prev) => ({ ...prev, estimatedCost: "" }))
                    }}
                    disabled={isPending}
                  />
                  {fieldErrors.estimatedCost && (
                    <p className="text-xs text-destructive">{fieldErrors.estimatedCost}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="approval-item-category">Kategori Perangkat (Opsional)</Label>
                <Input
                  id="approval-item-category"
                  placeholder="misal: Laptop, Monitor, Peripheral"
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          )}

          {/* Reason */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="approval-reason">Alasan Pengajuan</Label>
              <span className="text-[11px] text-muted-foreground">{reason.length}/1000</span>
            </div>
            <Textarea
              id="approval-reason"
              placeholder="Jelaskan kebutuhan atau latar belakang pengajuan ini..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              rows={3}
              disabled={isPending}
              data-testid="approval-reason-input"
            />
            {fieldErrors.reason && <p className="text-xs text-destructive">{fieldErrors.reason}</p>}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="approval-notes">Catatan Tambahan (Opsional)</Label>
              <span className="text-[11px] text-muted-foreground">{notes.length}/1000</span>
            </div>
            <Textarea
              id="approval-notes"
              placeholder="Informasi pendukung lain untuk approver..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              disabled={isPending}
              data-testid="approval-notes-input"
            />
            {fieldErrors.notes && <p className="text-xs text-destructive">{fieldErrors.notes}</p>}
          </div>

          <div className="flex items-center justify-between gap-2 border-t pt-4">
            <Link
              href="/approvals"
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              onClick={() => setIsOpen(false)}
            >
              Buka Inbox Approvals
            </Link>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                aria-busy={isPending}
                className="gap-1.5"
                data-testid="submit-approval-request-button"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                <span>{isPending ? "Mengirim..." : "Kirim Pengajuan"}</span>
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
