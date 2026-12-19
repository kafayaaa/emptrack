"use client"

import * as React from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Check, Loader2, RefreshCw, Search, UserCheck, X } from "lucide-react"
import { cn } from "cn"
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAuth, PERMISSIONS } from "@/features/auth"
import { useEmployees } from "@/features/employees/hooks/use-employees"
import type { Employee } from "@/features/employees/types"
import { useControllableState } from "@/hooks/use-controllable-state"
import { useDebounce } from "@/hooks/use-debounce"
import { applyServerValidationErrors } from "@/lib/form"
import { useAssignAsset } from "../hooks/use-assign-asset"
import {
  assignAssetSchema,
  type AssignAssetInput,
  type AssignAssetValues,
} from "../schema/asset-form.schema"
import type { Asset } from "../types"

export const ASSIGN_ASSET_FORM_FIELDS = ["employeeId", "notes"] as const
const ASSIGNEE_SEARCH_PAGE_SIZE = 20

export interface AssetAssignFormProps {
  enabled: boolean
  isSubmitting?: boolean
  onSubmit: (values: AssignAssetValues) => Promise<void>
  onCancel?: () => void
}

/**
 * Formulir penugasan aset dengan pencarian karyawan aktif server-side (pg_trgm full_name)
 * sehingga tetap dapat menemukan karyawan di luar 100 data pertama (EMPTRACK-194).
 */
export function AssetAssignForm({
  enabled,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: AssetAssignFormProps) {
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isListOpen, setIsListOpen] = React.useState(true)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [selectedEmployee, setSelectedEmployee] = React.useState<Employee | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)
  const listboxId = React.useId()

  const trimmedSearch = searchTerm.trim()
  const debouncedSearch = useDebounce(trimmedSearch, 300)

  const form = useForm<AssignAssetInput, unknown, AssignAssetValues>({
    resolver: zodResolver(assignAssetSchema),
    defaultValues: {
      employeeId: "",
      notes: "",
    },
    mode: "onTouched",
  })

  const watchedNotes = useWatch({ control: form.control, name: "notes" }) ?? ""

  const {
    data: employeesData,
    isLoading: isLoadingEmployees,
    isFetching: isFetchingEmployees,
    isError: isEmployeesError,
    error: employeesError,
    refetch: refetchEmployees,
  } = useEmployees(
    {
      page: 1,
      pageSize: ASSIGNEE_SEARCH_PAGE_SIZE,
      status: "active",
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    },
    { enabled },
  )

  const employees = React.useMemo(() => employeesData?.data ?? [], [employeesData?.data])
  const totalMatches = employeesData?.meta.total ?? employees.length

  const clampedActiveIndex = employees.length > 0 ? Math.min(activeIndex, employees.length - 1) : -1

  const handleSelectEmployee = React.useCallback(
    (employee: Employee) => {
      setSelectedEmployee(employee)
      setSearchTerm("")
      setIsListOpen(false)
      setFormError(null)
      form.setValue("employeeId", employee.id, { shouldValidate: true, shouldDirty: true })
      form.clearErrors("employeeId")
    },
    [form],
  )

  const handleClearSelection = React.useCallback(() => {
    setSelectedEmployee(null)
    setSearchTerm("")
    setActiveIndex(0)
    setIsListOpen(true)
    form.setValue("employeeId", "", { shouldValidate: false, shouldDirty: true })
  }, [form])

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setIsListOpen(true)
      setActiveIndex((prev) => (employees.length === 0 ? 0 : (prev + 1) % employees.length))
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setIsListOpen(true)
      setActiveIndex((prev) =>
        employees.length === 0 ? 0 : (prev - 1 + employees.length) % employees.length,
      )
    } else if (event.key === "Enter" && isListOpen && clampedActiveIndex >= 0) {
      const target = employees[clampedActiveIndex]
      if (target) {
        event.preventDefault()
        handleSelectEmployee(target)
      }
    } else if (event.key === "Escape" && isListOpen) {
      event.stopPropagation()
      setIsListOpen(false)
    }
  }

  const handleValid = async (values: AssignAssetValues) => {
    setFormError(null)
    try {
      await onSubmit({
        employeeId: values.employeeId,
        notes: values.notes?.trim() || null,
      })
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: ASSIGN_ASSET_FORM_FIELDS,
      })

      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        const description =
          mapping.unmappedMessages.length > 0
            ? mapping.unmappedMessages.join(" ")
            : err instanceof Error
              ? err.message
              : "Terjadi kesalahan sistem saat menugaskan aset."
        setFormError(description)
        toast.error("Gagal Menugaskan Aset", { description })
      }
    }
  }

  const isSearchingPending =
    isLoadingEmployees || isFetchingEmployees || trimmedSearch !== debouncedSearch

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValid)}
        className="space-y-4"
        noValidate
        data-testid="asset-assign-form"
      >
        {formError && (
          <div
            role="alert"
            data-testid="asset-assign-error"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <FormField
          control={form.control}
          name="employeeId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Karyawan Penerima <span className="text-destructive">*</span>
              </FormLabel>

              {selectedEmployee && (
                <div
                  data-testid="selected-assignee-card"
                  className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {selectedEmployee.fullName}
                    </p>
                    <p className="truncate text-muted-foreground">
                      <span className="font-mono">{selectedEmployee.employeeNumber}</span>
                      {" • "}
                      {selectedEmployee.department}
                      {" • "}
                      {selectedEmployee.position}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={isSubmitting}
                    onClick={handleClearSelection}
                    aria-label="Hapus pilihan karyawan penerima"
                    data-testid="clear-assignee-button"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
              )}

              <FormControl>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    role="combobox"
                    aria-expanded={isListOpen}
                    aria-controls={listboxId}
                    aria-autocomplete="list"
                    aria-activedescendant={
                      isListOpen && clampedActiveIndex >= 0 && employees[clampedActiveIndex]
                        ? `${listboxId}-option-${employees[clampedActiveIndex].id}`
                        : undefined
                    }
                    placeholder="Cari nama karyawan aktif..."
                    value={searchTerm}
                    onChange={(event) => {
                      setSearchTerm(event.target.value)
                      setActiveIndex(0)
                      setIsListOpen(true)
                    }}
                    onFocus={() => setIsListOpen(true)}
                    onKeyDown={handleSearchKeyDown}
                    disabled={isSubmitting}
                    className="pr-8 pl-8"
                    data-testid="assignee-search-input"
                  />
                  {isSearchingPending && (
                    <Loader2
                      className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </FormControl>

              {isListOpen && (
                <div className="overflow-hidden rounded-lg border border-border bg-popover shadow-sm">
                  {isEmployeesError ? (
                    <div
                      role="alert"
                      className="flex flex-col items-center gap-2 p-4 text-center text-xs text-muted-foreground"
                    >
                      <p className="text-destructive">
                        {employeesError?.message || "Gagal memuat daftar karyawan aktif."}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="gap-1"
                        onClick={() => void refetchEmployees()}
                      >
                        <RefreshCw className="size-3" aria-hidden="true" />
                        <span>Coba Lagi</span>
                      </Button>
                    </div>
                  ) : isLoadingEmployees ? (
                    <div className="flex items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      <span>Mencari karyawan aktif...</span>
                    </div>
                  ) : employees.length === 0 ? (
                    <p className="p-4 text-center text-xs text-muted-foreground">
                      {trimmedSearch
                        ? `Tidak ada karyawan aktif dengan nama "${trimmedSearch}".`
                        : "Belum ada karyawan aktif yang tersedia."}
                    </p>
                  ) : (
                    <>
                      <ul
                        id={listboxId}
                        role="listbox"
                        aria-label="Daftar karyawan aktif"
                        className="max-h-52 overflow-y-auto p-1"
                        data-testid="assignee-options-list"
                      >
                        {employees.map((employee, index) => {
                          const isSelected = field.value === employee.id
                          const isHighlighted = index === clampedActiveIndex
                          return (
                            <li
                              key={employee.id}
                              id={`${listboxId}-option-${employee.id}`}
                              role="option"
                              aria-selected={isSelected}
                              className={cn(
                                "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-xs transition-colors",
                                isHighlighted && "bg-muted",
                                isSelected && "bg-primary/10 text-primary",
                              )}
                              onMouseEnter={() => setActiveIndex(index)}
                              onMouseDown={(event) => {
                                event.preventDefault()
                                handleSelectEmployee(employee)
                              }}
                              data-testid={`assignee-option-${employee.id}`}
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">
                                  {employee.fullName}
                                </p>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  <span className="font-mono">{employee.employeeNumber}</span>
                                  {" • "}
                                  {employee.department}
                                  {" • "}
                                  {employee.position}
                                </p>
                              </div>
                              {isSelected && (
                                <Check
                                  className="size-4 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                              )}
                            </li>
                          )
                        })}
                      </ul>
                      {totalMatches > employees.length && (
                        <div className="border-t border-border/60 bg-muted/40 px-3 py-1.5 text-[11px] text-muted-foreground">
                          Menampilkan {employees.length} dari {totalMatches.toLocaleString("id-ID")}{" "}
                          karyawan aktif. Ketik nama untuk mempersempit hasil.
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <FormDescription>
                Hanya karyawan berstatus aktif yang dapat menerima penugasan aset.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel>Catatan Serah Terima (Opsional)</FormLabel>
                <span className="text-[11px] text-muted-foreground">{watchedNotes.length}/500</span>
              </div>
              <FormControl>
                <Textarea
                  placeholder="misal: Diberikan lengkap dengan charger dan tas laptop untuk onboarding."
                  disabled={isSubmitting}
                  value={field.value ?? ""}
                  onChange={(event) => field.onChange(event.target.value)}
                  maxLength={500}
                  rows={3}
                  data-testid="assign-notes-input"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-end gap-2 border-t pt-4">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Batal
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="gap-1.5"
            data-testid="submit-assign-asset-button"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <UserCheck className="size-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? "Menugaskan..." : "Tugaskan Aset"}</span>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export interface AssetAssignDialogProps {
  asset: Asset
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}

/**
 * Dialog transaksional untuk menugaskan aset tersedia ke karyawan aktif
 * melalui POST /api/assets/[id]/assign (EMPTRACK-194).
 */
export function AssetAssignDialog({
  asset,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  className,
}: AssetAssignDialogProps) {
  const { hasPermission } = useAuth()
  const canAssign = hasPermission(PERMISSIONS.assetsAssign)

  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useAssignAsset(asset.id, {
    suppressErrorToast: true,
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending && !nextOpen) return
      setIsOpen(nextOpen)
    },
    [isPending, setIsOpen],
  )

  const handleSubmit = React.useCallback(
    async (values: AssignAssetValues) => {
      if (isPending) return
      await mutateAsync(values)
      setIsOpen(false)
    },
    [isPending, mutateAsync, setIsOpen],
  )

  if (!canAssign) {
    return null
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== undefined ? (
        <DialogTrigger render={trigger as React.ReactElement} />
      ) : (
        <DialogTrigger
          render={
            <Button size="sm" className="gap-1.5 text-xs" data-testid="asset-assign-button">
              <UserCheck className="size-3.5" aria-hidden="true" />
              <span>Tugaskan Aset Ini</span>
            </Button>
          }
        />
      )}

      <DialogContent
        showCloseButton={!isPending}
        data-testid="asset-assign-dialog"
        className={cn("max-h-[90vh] overflow-y-auto sm:max-w-lg", className)}
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Tugaskan Aset</DialogTitle>
          <DialogDescription>
            Pilih karyawan aktif yang akan menerima{" "}
            <span className="font-medium text-foreground">{asset.name}</span> (
            <span className="font-mono text-foreground">{asset.assetTag}</span>).
          </DialogDescription>
        </DialogHeader>

        <div className="pt-1">
          <AssetAssignForm
            enabled={isOpen}
            isSubmitting={isPending}
            onSubmit={handleSubmit}
            onCancel={() => {
              if (!isPending) setIsOpen(false)
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
