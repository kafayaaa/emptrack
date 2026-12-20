"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FolderKanban,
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
import { useFormatters } from "@/i18n"
import { applyServerValidationErrors } from "@/lib/form"
import {
  useCreateProject,
  useDeleteProject,
  useDepartments,
  useProjects,
  useUpdateProject,
} from "../hooks/use-master-data"
import {
  PROJECT_STATUSES,
  createProjectFormSchema,
  type Department,
  type Project,
  type ProjectFormInput,
  type ProjectFormValues,
  type ProjectSortField,
  type ProjectStatus,
} from "../schema/master-data.schema"
import { SimplePaginationBar } from "./simple-pagination-bar"

const PROJECT_FIELDS = ["projectCode", "name", "departmentId", "status", "startDate"] as const

const PROJECT_STATUS_BADGE_CLASSES: Record<ProjectStatus, string> = {
  planning: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  on_hold: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  completed: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
}

interface ProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: Project | null
  departments: Department[]
}

function ProjectFormDialog({ open, onOpenChange, project, departments }: ProjectDialogProps) {
  const t = useTranslations("masterData.projects")
  const tStatus = useTranslations("masterData.projectStatus")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const isEdit = Boolean(project)
  const createMutation = useCreateProject({ suppressErrorToast: true })
  const updateMutation = useUpdateProject({ suppressErrorToast: true })
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const projectFormSchema = React.useMemo(
    () =>
      createProjectFormSchema({
        projectCodeRequired: tValidation("projectCodeRequired"),
        projectCodeMax: tValidation("projectCodeMax"),
        projectNameRequired: tValidation("projectNameRequired"),
        projectNameMax: tValidation("projectNameMax"),
        positiveId: tValidation("positiveId"),
        projectStatusRequired: tValidation("projectStatusRequired"),
        startDateRequired: tValidation("startDateRequired"),
        dateFormat: tValidation("dateFormat"),
        startDateInvalid: tValidation("startDateInvalid"),
      }),
    [tValidation],
  )

  const today = React.useMemo(() => new Date().toISOString().split("T")[0]!, [])

  const form = useForm<ProjectFormInput, unknown, ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      projectCode: project?.projectCode ?? "",
      name: project?.name ?? "",
      departmentId: project?.departmentId ?? "",
      status: project?.status ?? "planning",
      startDate: project?.startDate ?? today,
    },
    mode: "onTouched",
  })

  React.useEffect(() => {
    if (open) {
      form.reset({
        projectCode: project?.projectCode ?? "",
        name: project?.name ?? "",
        departmentId: project?.departmentId ?? "",
        status: project?.status ?? "planning",
        startDate: project?.startDate ?? today,
      })
    }
  }, [form, open, project, today])

  const handleSubmit = async (values: ProjectFormValues) => {
    try {
      if (project) {
        await updateMutation.mutateAsync({ id: project.id, data: values })
      } else {
        await createMutation.mutateAsync(values)
      }
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: PROJECT_FIELDS,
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
      <DialogContent showCloseButton={!isSubmitting} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>
            {isEdit ? t("editDesc", { code: project?.projectCode ?? "" }) : t("createDesc")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="projectCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("colCode")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("codePlaceholder")}
                        maxLength={30}
                        disabled={isSubmitting}
                        className="font-mono uppercase"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("colStartDate")}</FormLabel>
                    <FormControl>
                      <Input type="date" disabled={isSubmitting} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("statusLabel")}</FormLabel>
                    <Select
                      value={field.value ?? "planning"}
                      onValueChange={(val) => field.onChange(val ?? "planning")}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("selectStatus")}>
                            {(val) =>
                              val && (PROJECT_STATUSES as readonly string[]).includes(val)
                                ? tStatus(val as ProjectStatus)
                                : t("selectStatus")
                            }
                          </SelectValue>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROJECT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {tStatus(st)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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

export function ProjectsManager() {
  const t = useTranslations("masterData.projects")
  const tStatus = useTranslations("masterData.projectStatus")
  const tCommon = useTranslations("common")
  const { formatDate } = useFormatters()
  const canCreate = usePermission(PERMISSIONS.projectsCreate)
  const canUpdate = usePermission(PERMISSIONS.projectsUpdate)
  const canDelete = usePermission(PERMISSIONS.projectsDelete)
  const canViewDepartments = usePermission(PERMISSIONS.departmentsView)
  const hasActions = canUpdate || canDelete

  const [page, setPage] = React.useState(1)
  const [searchInput, setSearchInput] = React.useState("")
  const [departmentFilter, setDepartmentFilter] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("")
  const [sortBy, setSortBy] = React.useState<ProjectSortField>("projectCode")
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("asc")
  const debouncedSearch = useDebounce(searchInput.trim(), 300)

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingProject, setEditingProject] = React.useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = React.useState<Project | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)

  const { data: departmentsData } = useDepartments(
    { page: 1, pageSize: 100 },
    { enabled: canViewDepartments },
  )
  const departments = React.useMemo(() => departmentsData?.data ?? [], [departmentsData?.data])

  const { data, isLoading, isFetching, isError, error, refetch } = useProjects({
    page,
    pageSize: 15,
    sortBy,
    sortOrder,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(departmentFilter ? { departmentId: departmentFilter } : {}),
    ...(statusFilter ? { status: statusFilter as ProjectStatus } : {}),
  })

  const deleteMutation = useDeleteProject({ suppressErrorToast: true })

  const projects = data?.data ?? []
  const meta = data?.meta

  const departmentFilterOptions = React.useMemo(
    () => departments.map((d) => ({ value: d.id, label: d.name })),
    [departments],
  )
  const statusFilterOptions = React.useMemo(
    () => PROJECT_STATUSES.map((st) => ({ value: st, label: tStatus(st) })),
    [tStatus],
  )

  const hasActiveFilters = Boolean(searchInput.trim() || departmentFilter || statusFilter)

  const toggleSort = (field: ProjectSortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortBy(field)
      setSortOrder("asc")
    }
    setPage(1)
  }

  const renderSortIcon = (field: ProjectSortField) => {
    if (sortBy !== field)
      return <ArrowUpDown className="ml-1 size-3.5 opacity-40" aria-hidden="true" />
    return sortOrder === "asc" ? (
      <ArrowUp className="ml-1 size-3.5" aria-hidden="true" />
    ) : (
      <ArrowDown className="ml-1 size-3.5" aria-hidden="true" />
    )
  }

  const handleConfirmDelete = async () => {
    if (!deletingProject || deleteMutation.isPending) return
    setDeleteError(null)
    try {
      await deleteMutation.mutateAsync(deletingProject.id)
      setDeletingProject(null)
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
            data-testid="btn-create-project"
            onClick={() => {
              setEditingProject(null)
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
          title={t("statusFilter")}
          options={statusFilterOptions}
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val)
            setPage(1)
          }}
          ariaLabel={t("statusFilterAria")}
        />

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("")
              setDepartmentFilter("")
              setStatusFilter("")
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
                    <TableHead className="w-36">
                      <button
                        type="button"
                        onClick={() => toggleSort("projectCode")}
                        className="inline-flex items-center font-medium hover:text-foreground"
                      >
                        {t("colCode")}
                        {renderSortIcon("projectCode")}
                      </button>
                    </TableHead>
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        className="inline-flex items-center font-medium hover:text-foreground"
                      >
                        {t("colName")}
                        {renderSortIcon("name")}
                      </button>
                    </TableHead>
                    <TableHead>{t("colDepartment")}</TableHead>
                    <TableHead className="w-36">{t("colStatus")}</TableHead>
                    <TableHead className="w-36">
                      <button
                        type="button"
                        onClick={() => toggleSort("startDate")}
                        className="inline-flex items-center font-medium hover:text-foreground"
                      >
                        {t("colStartDate")}
                        {renderSortIcon("startDate")}
                      </button>
                    </TableHead>
                    {hasActions && (
                      <TableHead className="w-28 text-right">{tCommon("actions")}</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 6 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <Skeleton className="h-5 w-20" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-52" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-28" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-24" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-24" />
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <Skeleton className="ml-auto h-7 w-16" />
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  ) : projects.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={hasActions ? 6 : 5}
                        className="h-36 text-center text-sm text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <FolderKanban
                            className="size-8 text-muted-foreground/50"
                            aria-hidden="true"
                          />
                          <span>{hasActiveFilters ? t("emptyFilter") : t("emptyDefault")}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    projects.map((project) => (
                      <TableRow key={project.id}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono text-xs">
                            {project.projectCode}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {project.name}
                        </TableCell>
                        <TableCell>
                          {project.department?.name ??
                            t("deptFallback", { id: project.departmentId })}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={PROJECT_STATUS_BADGE_CLASSES[project.status]}
                          >
                            {tStatus(project.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {formatDate(project.startDate)}
                        </TableCell>
                        {hasActions && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {canUpdate && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={t("editAria", { code: project.projectCode })}
                                  onClick={() => {
                                    setEditingProject(project)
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
                                  aria-label={t("deleteAria", { code: project.projectCode })}
                                  onClick={() => {
                                    setDeleteError(null)
                                    setDeletingProject(project)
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
                itemLabel={tCommon("items.projects")}
              />
            )}
          </>
        )}
      </div>

      <ProjectFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        project={editingProject}
        departments={departments}
      />

      <AlertDialog
        open={Boolean(deletingProject)}
        onOpenChange={(next) => {
          if (!next && !deleteMutation.isPending) {
            setDeletingProject(null)
            setDeleteError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDesc", {
                code: deletingProject?.projectCode ?? "",
                name: deletingProject?.name ?? "",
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
