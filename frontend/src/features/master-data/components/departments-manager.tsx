"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import { Building2, Loader2, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react"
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { PERMISSIONS, usePermission } from "@/features/auth"
import { useDebounce } from "@/hooks/use-debounce"
import { applyServerValidationErrors } from "@/lib/form"
import {
  useCreateDepartment,
  useDeleteDepartment,
  useDepartments,
  useUpdateDepartment,
} from "../hooks/use-master-data"
import {
  createDepartmentFormSchema,
  type Department,
  type DepartmentFormInput,
  type DepartmentFormValues,
} from "../schema/master-data.schema"
import { SimplePaginationBar } from "./simple-pagination-bar"

const DEPARTMENT_FIELDS = ["name", "code"] as const

interface DepartmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  department: Department | null
}

function DepartmentFormDialog({ open, onOpenChange, department }: DepartmentDialogProps) {
  const t = useTranslations("masterData.departments")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const isEdit = Boolean(department)
  const createMutation = useCreateDepartment({ suppressErrorToast: true })
  const updateMutation = useUpdateDepartment({ suppressErrorToast: true })
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const departmentFormSchema = React.useMemo(
    () =>
      createDepartmentFormSchema({
        departmentNameRequired: tValidation("departmentNameRequired"),
        departmentNameMax: tValidation("departmentNameMax"),
        departmentCodeRequired: tValidation("departmentCodeRequired"),
        departmentCodeMax: tValidation("departmentCodeMax"),
      }),
    [tValidation],
  )

  const form = useForm<DepartmentFormInput, unknown, DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      name: department?.name ?? "",
      code: department?.code ?? "",
    },
    mode: "onTouched",
  })

  React.useEffect(() => {
    if (open) {
      form.reset({
        name: department?.name ?? "",
        code: department?.code ?? "",
      })
    }
  }, [department, form, open])

  const handleSubmit = async (values: DepartmentFormValues) => {
    try {
      if (department) {
        await updateMutation.mutateAsync({ id: department.id, data: values })
      } else {
        await createMutation.mutateAsync(values)
      }
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: DEPARTMENT_FIELDS,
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
            {isEdit ? t("editDesc", { name: department?.name ?? "" }) : t("createDesc")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("colName")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("codeLabel")}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t("codePlaceholder")}
                      maxLength={20}
                      disabled={isSubmitting}
                      className="font-mono uppercase"
                      {...field}
                    />
                  </FormControl>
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

export function DepartmentsManager() {
  const t = useTranslations("masterData.departments")
  const tCommon = useTranslations("common")
  const canCreate = usePermission(PERMISSIONS.departmentsCreate)
  const canUpdate = usePermission(PERMISSIONS.departmentsUpdate)
  const canDelete = usePermission(PERMISSIONS.departmentsDelete)
  const hasActions = canUpdate || canDelete

  const [page, setPage] = React.useState(1)
  const [searchInput, setSearchInput] = React.useState("")
  const debouncedSearch = useDebounce(searchInput.trim(), 300)

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingDepartment, setEditingDepartment] = React.useState<Department | null>(null)
  const [deletingDepartment, setDeletingDepartment] = React.useState<Department | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const { data, isLoading, isFetching, isError, error, refetch } = useDepartments({
    page,
    pageSize: 15,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  })

  const deleteMutation = useDeleteDepartment({ suppressErrorToast: true })

  const departments = data?.data ?? []
  const meta = data?.meta

  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    setPage(1)
  }

  const handleConfirmDelete = async () => {
    if (!deletingDepartment || deleteMutation.isPending) return
    setDeleteError(null)
    try {
      await deleteMutation.mutateAsync(deletingDepartment.id)
      setDeletingDepartment(null)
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
            data-testid="btn-create-department"
            onClick={() => {
              setEditingDepartment(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{t("add")}</span>
          </Button>
        )}
      </div>

      <div className="relative max-w-xs">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchAria")}
          className="h-9 pl-8 text-sm"
        />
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
                    <TableHead className="w-28">{t("colCode")}</TableHead>
                    <TableHead>{t("colName")}</TableHead>
                    <TableHead className="w-28 text-right">{t("colPositions")}</TableHead>
                    <TableHead className="w-28 text-right">{t("colProjects")}</TableHead>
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
                          <Skeleton className="h-5 w-16" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-44" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Skeleton className="ml-auto h-5 w-8" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Skeleton className="ml-auto h-5 w-8" />
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <Skeleton className="ml-auto h-7 w-16" />
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  ) : departments.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={hasActions ? 5 : 4}
                        className="h-36 text-center text-sm text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Building2
                            className="size-8 text-muted-foreground/50"
                            aria-hidden="true"
                          />
                          <span>
                            {debouncedSearch
                              ? t("emptySearch", { search: debouncedSearch })
                              : t("emptyDefault")}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    departments.map((dept) => (
                      <TableRow key={dept.id}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {dept.code}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium text-foreground">{dept.name}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {dept.positionsCount ?? 0}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {dept.projectsCount ?? 0}
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {canUpdate && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t("editAria", { name: dept.name })}
                                  onClick={() => {
                                    setEditingDepartment(dept)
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
                                  aria-label={t("deleteAria", { name: dept.name })}
                                  onClick={() => {
                                    setDeleteError(null)
                                    setDeletingDepartment(dept)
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
                itemLabel={tCommon("items.departments")}
              />
            )}
          </>
        )}
      </div>

      <DepartmentFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        department={editingDepartment}
      />

      <AlertDialog
        open={Boolean(deletingDepartment)}
        onOpenChange={(next) => {
          if (!next && !deleteMutation.isPending) {
            setDeletingDepartment(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDesc", {
                name: deletingDepartment?.name ?? "",
                code: deletingDepartment?.code ?? "",
              })}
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
