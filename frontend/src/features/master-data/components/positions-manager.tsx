"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import {
  Briefcase,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { DataTableSelectFilter } from "@/components/shared/data-table"
import { PERMISSIONS, usePermission } from "@/features/auth"
import { useDebounce } from "@/hooks/use-debounce"
import { applyServerValidationErrors } from "@/lib/form"
import {
  useCreatePosition,
  useDeletePosition,
  useDepartments,
  usePositions,
  useUpdatePosition,
} from "../hooks/use-master-data"
import {
  POSITION_LEVEL_OPTIONS,
  createPositionFormSchema,
  type Department,
  type Position,
  type PositionFormInput,
  type PositionFormValues,
} from "../schema/master-data.schema"
import { SimplePaginationBar } from "./simple-pagination-bar"

const POSITION_FIELDS = ["departmentId", "title", "level"] as const

interface PositionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  position: Position | null
  departments: Department[]
}

function PositionFormDialog({ open, onOpenChange, position, departments }: PositionDialogProps) {
  const t = useTranslations("masterData.positions")
  const tLevels = useTranslations("common.levels")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const isEdit = Boolean(position)
  const createMutation = useCreatePosition({ suppressErrorToast: true })
  const updateMutation = useUpdatePosition({ suppressErrorToast: true })
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const positionFormSchema = React.useMemo(
    () =>
      createPositionFormSchema({
        positiveId: tValidation("positiveId"),
        positionTitleRequired: tValidation("positionTitleRequired"),
        positionTitleMax: tValidation("positionTitleMax"),
        positionLevelRequired: tValidation("positionLevelRequired"),
        positionLevelInt: tValidation("positionLevelInt"),
        positionLevelMin: tValidation("positionLevelMin"),
        positionLevelMax: tValidation("positionLevelMax"),
      }),
    [tValidation],
  )

  const getLevelLabel = (level: number) => {
    if (level === 1 || level === 2 || level === 3 || level === 4) {
      return tLevels(String(level) as "1" | "2" | "3" | "4")
    }
    return tLevels("fallback", { level })
  }

  const form = useForm<PositionFormInput, unknown, PositionFormValues>({
    resolver: zodResolver(positionFormSchema),
    defaultValues: {
      departmentId: position?.departmentId ?? "",
      title: position?.title ?? "",
      level: position?.level ?? 1,
    },
    mode: "onTouched",
  })

  React.useEffect(() => {
    if (open) {
      form.reset({
        departmentId: position?.departmentId ?? "",
        title: position?.title ?? "",
        level: position?.level ?? 1,
      })
    }
  }, [form, open, position])

  const handleSubmit = async (values: PositionFormValues) => {
    try {
      if (position) {
        await updateMutation.mutateAsync({ id: position.id, data: values })
      } else {
        await createMutation.mutateAsync(values)
      }
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: POSITION_FIELDS,
      })
      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        toast.error(isEdit ? t("toastUpdateError") : t("toastCreateError"), {
          description:
            mapping.unmappedMessages.join(" ") ||
            (err instanceof Error ? err.message : tCommon("serverError")),
        })
      }
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isSubmitting) onOpenChange(next)
      }}
    >
      <DialogContent showCloseButton={!isSubmitting} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>
            {isEdit ? t("editDesc", { title: position?.title ?? "" }) : t("createDesc")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="departmentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("colDepartment")}</FormLabel>
                  <Select
                    value={field.value != null ? String(field.value) : ""}
                    onValueChange={(val) => field.onChange(val ?? "")}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("selectDepartment")}>
                          {(val) => {
                            const matched = departments.find((d) => d.id === val)
                            return matched ? matched.name : t("selectDepartment")
                          }}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name} ({dept.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("colTitle")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("titlePlaceholder")} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="level"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("levelLabel")}</FormLabel>
                  <Select
                    value={String(field.value ?? 1)}
                    onValueChange={(val) => field.onChange(Number(val ?? 1))}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("selectLevel")}>
                          {(val) => (val ? getLevelLabel(Number(val)) : t("selectLevel"))}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {POSITION_LEVEL_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={String(opt.value)}>
                          {getLevelLabel(opt.value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
                )}
                {isSubmitting
                  ? tCommon("saving")
                  : isEdit
                    ? tCommon("saveChanges")
                    : tCommon("create")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export function PositionsManager() {
  const t = useTranslations("masterData.positions")
  const tLevels = useTranslations("common.levels")
  const tCommon = useTranslations("common")
  const canCreate = usePermission(PERMISSIONS.positionsCreate)
  const canUpdate = usePermission(PERMISSIONS.positionsUpdate)
  const canDelete = usePermission(PERMISSIONS.positionsDelete)
  const canViewDepartments = usePermission(PERMISSIONS.departmentsView)
  const hasActions = canUpdate || canDelete

  const getLevelLabel = React.useCallback(
    (level: number) => {
      if (level === 1 || level === 2 || level === 3 || level === 4) {
        return tLevels(String(level) as "1" | "2" | "3" | "4")
      }
      return tLevels("fallback", { level })
    },
    [tLevels],
  )

  const [page, setPage] = React.useState(1)
  const [searchInput, setSearchInput] = React.useState("")
  const [departmentFilter, setDepartmentFilter] = React.useState("")
  const [levelFilter, setLevelFilter] = React.useState("")
  const debouncedSearch = useDebounce(searchInput.trim(), 300)

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingPosition, setEditingPosition] = React.useState<Position | null>(null)
  const [deletingPosition, setDeletingPosition] = React.useState<Position | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const { data: departmentsData } = useDepartments(
    { page: 1, pageSize: 100 },
    { enabled: canViewDepartments },
  )
  const departments = React.useMemo(() => departmentsData?.data ?? [], [departmentsData?.data])

  const { data, isLoading, isFetching, isError, error, refetch } = usePositions({
    page,
    pageSize: 15,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(departmentFilter ? { departmentId: departmentFilter } : {}),
    ...(levelFilter ? { level: Number(levelFilter) } : {}),
  })

  const deleteMutation = useDeletePosition({ suppressErrorToast: true })

  const positions = data?.data ?? []
  const meta = data?.meta

  const departmentFilterOptions = React.useMemo(
    () => departments.map((d) => ({ value: d.id, label: d.name })),
    [departments],
  )
  const levelFilterOptions = React.useMemo(
    () =>
      POSITION_LEVEL_OPTIONS.map((l) => ({
        value: String(l.value),
        label: getLevelLabel(l.value),
      })),
    [getLevelLabel],
  )

  const hasActiveFilters = Boolean(searchInput.trim() || departmentFilter || levelFilter)

  const handleConfirmDelete = async () => {
    if (!deletingPosition || deleteMutation.isPending) return
    setDeleteError(null)
    try {
      await deleteMutation.mutateAsync(deletingPosition.id)
      setDeletingPosition(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("deleteError")
      setDeleteError(msg)
      toast.error(t("toastDeleteError"), { description: msg })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {t("title")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">{t("subtitle")}</p>
        </div>
        {canCreate && (
          <Button
            size="sm"
            className="gap-1.5 self-start sm:self-auto"
            data-testid="btn-create-position"
            onClick={() => {
              setEditingPosition(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{t("add")}</span>
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value)
              setPage(1)
            }}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchAria")}
            className="h-8 pl-8 text-xs"
          />
        </div>

        {canViewDepartments && (
          <DataTableSelectFilter
            title={t("departmentFilter")}
            options={departmentFilterOptions}
            value={departmentFilter}
            onValueChange={(val) => {
              setDepartmentFilter(val)
              setPage(1)
            }}
            ariaLabel={t("departmentFilterAria")}
          />
        )}

        <DataTableSelectFilter
          title={t("levelFilter")}
          options={levelFilterOptions}
          value={levelFilter}
          onValueChange={(val) => {
            setLevelFilter(val)
            setPage(1)
          }}
          ariaLabel={t("levelFilterAria")}
        />

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("")
              setDepartmentFilter("")
              setLevelFilter("")
              setPage(1)
            }}
            className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{tCommon("resetFilter")}</span>
          </Button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
        {isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm font-medium text-destructive">
              {error?.message || t("loadError")}
            </p>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void refetch()}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>{tCommon("retry")}</span>
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table aria-label={t("tableAria")}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("colTitle")}</TableHead>
                    <TableHead>{t("colDepartment")}</TableHead>
                    <TableHead className="w-56">{t("colLevel")}</TableHead>
                    {hasActions && (
                      <TableHead className="w-28 text-right">{tCommon("actions")}</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Skeleton className="h-5 w-44" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-32" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-36" />
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <Skeleton className="ml-auto h-7 w-16" />
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  ) : positions.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={hasActions ? 4 : 3}
                        className="h-36 text-center text-sm text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Briefcase
                            className="size-8 text-muted-foreground/50"
                            aria-hidden="true"
                          />
                          <span>{hasActiveFilters ? t("emptyFilter") : t("emptyDefault")}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    positions.map((pos) => (
                      <TableRow key={pos.id}>
                        <TableCell className="font-medium text-foreground">{pos.title}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span>
                              {pos.department?.name ?? t("deptFallback", { id: pos.departmentId })}
                            </span>
                            {pos.department?.code && (
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {pos.department.code}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs font-normal">
                            {getLevelLabel(pos.level)}
                          </Badge>
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {canUpdate && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t("editAria", { title: pos.title })}
                                  onClick={() => {
                                    setEditingPosition(pos)
                                    setDialogOpen(true)
                                  }}
                                >
                                  <Pencil className="size-3.5" aria-hidden="true" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  aria-label={t("deleteAria", { title: pos.title })}
                                  onClick={() => {
                                    setDeleteError(null)
                                    setDeletingPosition(pos)
                                  }}
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {meta && (
              <SimplePaginationBar
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                isFetching={isFetching}
                onPageChange={setPage}
                itemLabel={tCommon("items.positions")}
              />
            )}
          </>
        )}
      </div>

      <PositionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        position={editingPosition}
        departments={departments}
      />

      <AlertDialog
        open={Boolean(deletingPosition)}
        onOpenChange={(next) => {
          if (!next && !deleteMutation.isPending) {
            setDeletingPosition(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDesc", { title: deletingPosition?.title ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <p role="alert" className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
              {deleteError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                void handleConfirmDelete()
              }}
              className="text-destructive-foreground bg-destructive hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? tCommon("deleting") : tCommon("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
