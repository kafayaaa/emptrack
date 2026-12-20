"use client"

import * as React from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  UserCog,
  UserX,
} from "lucide-react"
import { useTranslations } from "next-intl"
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
  FormDescription,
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
import { getPrimaryRoleLabel, PERMISSIONS, ROLE_NAMES, usePermission } from "@/features/auth"
import { EmployeePickerCombobox } from "@/features/employees/components/employee-picker-combobox"
import { SimplePaginationBar } from "@/features/master-data/components/simple-pagination-bar"
import { useDebounce } from "@/hooks/use-debounce"
import { applyServerValidationErrors } from "@/lib/form"
import { useCreateUser, useUpdateUser, useUpdateUserRole, useUsers } from "../hooks/use-users"
import {
  MANAGED_USER_ROLES,
  createUserCreateSchema,
  createUserEditFormSchema,
  createUserRoleUpdateSchema,
  type ManagedUser,
  type ManagedUserRole,
  type UserCreateInput,
  type UserCreateValues,
  type UserEditFormInput,
  type UserEditFormValues,
  type UserRoleUpdateValues,
} from "../schema/user.schema"

const CREATE_USER_FIELDS = ["name", "email", "password", "role", "isActive", "employeeId"] as const
const EDIT_USER_FIELDS = ["name", "email", "isActive", "employeeId"] as const
const ROLE_FIELDS = ["role"] as const

function UserCreateDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("users")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const createMutation = useCreateUser({ suppressErrorToast: true })
  const isSubmitting = createMutation.isPending

  const userCreateSchema = React.useMemo(
    () =>
      createUserCreateSchema({
        nameRequired: tValidation("nameRequired"),
        nameMax: tValidation("nameMax"),
        emailRequired: tValidation("emailRequired"),
        emailInvalid: tValidation("emailInvalid"),
        emailMax: tValidation("emailMax"),
        passwordMin: tValidation("passwordMin"),
        passwordMax: tValidation("passwordMax"),
        passwordLower: tValidation("passwordLower"),
        passwordUpper: tValidation("passwordUpper"),
        passwordDigit: tValidation("passwordDigit"),
        passwordSymbol: tValidation("passwordSymbol"),
        roleRequired: tValidation("roleRequired"),
      }),
    [tValidation],
  )

  const form = useForm<UserCreateInput, unknown, UserCreateValues>({
    resolver: zodResolver(userCreateSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: ROLE_NAMES.Employee,
      isActive: true,
      employeeId: null,
    },
    mode: "onTouched",
  })

  React.useEffect(() => {
    if (open) {
      form.reset({
        name: "",
        email: "",
        password: "",
        role: ROLE_NAMES.Employee,
        isActive: true,
        employeeId: null,
      })
    }
  }, [form, open])

  const handleSubmit = async (values: UserCreateValues) => {
    try {
      await createMutation.mutateAsync(values)
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: CREATE_USER_FIELDS,
      })
      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        toast.error(t("toastCreateError"), {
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
      <DialogContent
        showCloseButton={!isSubmitting}
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{t("createTitle")}</DialogTitle>
          <DialogDescription>{t("createDesc")}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameLabel")}</FormLabel>
                  <FormControl>
                    <Input placeholder={t("namePlaceholder")} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("emailLabel")}</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder={t("emailPlaceholder")}
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("passwordLabel")}</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder={t("passwordPlaceholder")}
                      disabled={isSubmitting}
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{t("passwordHint")}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("roleLabel")}</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(val) => field.onChange(val ?? ROLE_NAMES.Employee)}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={t("selectRole")}>
                            {(val) => val || t("selectRole")}
                          </SelectValue>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {MANAGED_USER_ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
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
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2.5 self-end rounded-md border border-border px-3 py-2">
                    <FormControl>
                      <input
                        type="checkbox"
                        checked={Boolean(field.value)}
                        onChange={(e) => field.onChange(e.target.checked)}
                        disabled={isSubmitting}
                        className="h-4 w-4 rounded border-input text-primary focus:ring-ring"
                      />
                    </FormControl>
                    <FormLabel className="!mt-0 cursor-pointer text-sm font-normal">
                      {t("activeLabel")}
                    </FormLabel>
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="employeeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("linkEmployeeOptional")}</FormLabel>
                  <FormControl>
                    <EmployeePickerCombobox
                      value={field.value != null && field.value !== "" ? String(field.value) : null}
                      onValueChange={(nextId) => field.onChange(nextId)}
                      placeholder={t("linkEmployeePlaceholder")}
                      ariaLabel={t("linkEmployeeAria")}
                      clearAriaLabel={t("unlinkEmployeeAria")}
                      disabled={isSubmitting}
                      enabled={open}
                      data-testid="create-user-employee-picker"
                    />
                  </FormControl>
                  <FormDescription>{t("linkEmployeeHint")}</FormDescription>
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
                {isSubmitting ? tCommon("creating") : t("submitCreate")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function UserEditDialog({
  user,
  open,
  onOpenChange,
}: {
  user: ManagedUser | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("users")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const updateMutation = useUpdateUser({ suppressErrorToast: true })
  const isSubmitting = updateMutation.isPending

  const userEditFormSchema = React.useMemo(
    () =>
      createUserEditFormSchema({
        nameRequired: tValidation("nameRequired"),
        nameMax: tValidation("nameMax"),
        emailRequired: tValidation("emailRequired"),
        emailInvalid: tValidation("emailInvalid"),
        emailMax: tValidation("emailMax"),
      }),
    [tValidation],
  )

  const form = useForm<UserEditFormInput, unknown, UserEditFormValues>({
    resolver: zodResolver(userEditFormSchema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      isActive: user?.isActive ?? true,
      employeeId: user?.employeeId ?? null,
    },
    mode: "onTouched",
  })

  React.useEffect(() => {
    if (open && user) {
      form.reset({
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        employeeId: user.employeeId ?? null,
      })
    }
  }, [form, open, user])

  const handleSubmit = async (values: UserEditFormValues) => {
    if (!user) return
    try {
      await updateMutation.mutateAsync({
        id: user.id,
        data: {
          name: values.name,
          email: values.email,
          isActive: values.isActive,
          employeeId: values.employeeId ?? null,
        },
      })
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: EDIT_USER_FIELDS,
      })
      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        toast.error(t("toastUpdateError"), {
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
      <DialogContent
        showCloseButton={!isSubmitting}
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editDesc", { name: user?.name ?? "" })}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("nameLabel")}</FormLabel>
                  <FormControl>
                    <Input disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("emailLabel")}</FormLabel>
                  <FormControl>
                    <Input type="email" disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-y-0 space-x-3 rounded-lg border border-border p-3">
                  <FormControl>
                    <input
                      type="checkbox"
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked)}
                      disabled={isSubmitting}
                      className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-ring"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="cursor-pointer">{t("activeLabel")}</FormLabel>
                    <FormDescription>{t("activeDesc")}</FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="employeeId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("colLinkedEmployee")}</FormLabel>
                  <FormControl>
                    <EmployeePickerCombobox
                      value={field.value != null && field.value !== "" ? String(field.value) : null}
                      initialEmployee={user?.employee ?? null}
                      onValueChange={(nextId) => field.onChange(nextId)}
                      placeholder={t("editEmployeePlaceholder")}
                      ariaLabel={t("editEmployeeAria")}
                      clearAriaLabel={t("unlinkEmployeeAria")}
                      disabled={isSubmitting}
                      enabled={open}
                      data-testid="edit-user-employee-picker"
                    />
                  </FormControl>
                  <FormDescription>{t("editEmployeeHint")}</FormDescription>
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
                {isSubmitting ? tCommon("saving") : tCommon("saveChanges")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function UserRoleDialog({
  user,
  open,
  onOpenChange,
}: {
  user: ManagedUser | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("users")
  const tCommon = useTranslations("common")
  const tValidation = useTranslations("validation")
  const roleMutation = useUpdateUserRole({ suppressErrorToast: true })
  const isSubmitting = roleMutation.isPending
  const initialRole = (getPrimaryRoleLabel(user?.roles) as ManagedUserRole) || ROLE_NAMES.Employee

  const userRoleUpdateSchema = React.useMemo(
    () =>
      createUserRoleUpdateSchema({
        roleRequired: tValidation("roleRequired"),
      }),
    [tValidation],
  )

  const form = useForm<UserRoleUpdateValues>({
    resolver: zodResolver(userRoleUpdateSchema),
    defaultValues: { role: initialRole },
  })

  React.useEffect(() => {
    if (open && user) {
      const currentRole = MANAGED_USER_ROLES.includes(initialRole)
        ? initialRole
        : ROLE_NAMES.Employee
      form.reset({ role: currentRole })
    }
  }, [form, initialRole, open, user])

  const handleSubmit = async (values: UserRoleUpdateValues) => {
    if (!user) return
    try {
      await roleMutation.mutateAsync({ id: user.id, data: values })
      onOpenChange(false)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: ROLE_FIELDS,
      })
      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        toast.error(t("toastRoleError"), {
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
          <DialogTitle>{t("roleDialogTitle")}</DialogTitle>
          <DialogDescription>{t("roleDialogDesc", { name: user?.name ?? "" })}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("newRoleLabel")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val ?? ROLE_NAMES.Employee)}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("selectRole")}>
                          {(val) => val || t("selectRole")}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MANAGED_USER_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {role}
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
                {isSubmitting ? tCommon("saving") : t("submitRole")}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

export function UsersManager() {
  const t = useTranslations("users")
  const tCommon = useTranslations("common")
  const canCreate = usePermission(PERMISSIONS.usersCreate)
  const canUpdate = usePermission(PERMISSIONS.usersUpdate)

  const statusFilterOptions = React.useMemo(
    () => [
      { value: "true", label: tCommon("active") },
      { value: "false", label: tCommon("inactive") },
    ],
    [tCommon],
  )

  const [page, setPage] = React.useState(1)
  const [searchInput, setSearchInput] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("")
  const debouncedSearch = useDebounce(searchInput.trim(), 300)

  const [createOpen, setCreateOpen] = React.useState(false)
  const [editingUser, setEditingUser] = React.useState<ManagedUser | null>(null)
  const [roleTargetUser, setRoleTargetUser] = React.useState<ManagedUser | null>(null)
  const [toggleTargetUser, setToggleTargetUser] = React.useState<ManagedUser | null>(null)
  const [toggleError, setToggleError] = React.useState<string | null>(null)

  const { data, isLoading, isFetching, isError, error, refetch } = useUsers({
    page,
    pageSize: 15,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(roleFilter ? { role: roleFilter as ManagedUserRole } : {}),
    ...(statusFilter ? { isActive: statusFilter as "true" | "false" } : {}),
  })

  const updateMutation = useUpdateUser({ suppressErrorToast: true })

  const users = data?.data ?? []
  const meta = data?.meta
  const hasActiveFilters = Boolean(searchInput.trim() || roleFilter || statusFilter)

  const handleConfirmToggleStatus = async () => {
    if (!toggleTargetUser || updateMutation.isPending) return
    setToggleError(null)
    const nextActive = !toggleTargetUser.isActive
    try {
      await updateMutation.mutateAsync({
        id: toggleTargetUser.id,
        data: { isActive: nextActive },
      })
      toast.success(nextActive ? t("activatedToast") : t("deactivatedToast"), {
        description: nextActive
          ? t("activatedDesc", { name: toggleTargetUser.name })
          : t("deactivatedDesc", { name: toggleTargetUser.name }),
      })
      setToggleTargetUser(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("toggleErrorFallback")
      setToggleError(msg)
      toast.error(t("toggleErrorTitle"), { description: msg })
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
            data-testid="btn-create-user"
            onClick={() => setCreateOpen(true)}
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

        <DataTableSelectFilter
          title={t("roleFilter")}
          options={MANAGED_USER_ROLES}
          value={roleFilter}
          onValueChange={(val) => {
            setRoleFilter(val)
            setPage(1)
          }}
          ariaLabel={t("roleFilterAria")}
        />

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
              setRoleFilter("")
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
                    <TableHead>{t("colUser")}</TableHead>
                    <TableHead className="w-40">{t("colRole")}</TableHead>
                    <TableHead className="w-28">{t("colStatus")}</TableHead>
                    <TableHead>{t("colLinkedEmployee")}</TableHead>
                    {canUpdate && (
                      <TableHead className="w-36 text-right">{tCommon("actions")}</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <div className="space-y-1.5">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-3 w-48" />
                          </div>
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-24" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-5 w-16" />
                        </TableCell>
                        <TableCell>
                          <Skeleton className="h-4 w-40" />
                        </TableCell>
                        {canUpdate && (
                          <TableCell className="text-right">
                            <Skeleton className="ml-auto h-7 w-24" />
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  ) : users.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canUpdate ? 5 : 4}
                        className="h-36 text-center text-sm text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <UserCog className="size-8 text-muted-foreground/50" aria-hidden="true" />
                          <span>{hasActiveFilters ? t("emptyFilter") : t("emptyDefault")}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs">
                            {getPrimaryRoleLabel(user.roles)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              user.isActive
                                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : "border-destructive/30 bg-destructive/10 text-destructive"
                            }
                          >
                            {user.isActive ? tCommon("active") : tCommon("inactive")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {user.employeeId ? (
                            <Link
                              href={`/employees/${user.employeeId}`}
                              className="text-xs font-medium text-primary hover:underline"
                            >
                              {user.employee
                                ? `${user.employee.employeeNumber} — ${user.employee.fullName}`
                                : t("employeeFallback", { id: user.employeeId })}
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground">{t("unlinked")}</span>
                          )}
                        </TableCell>
                        {canUpdate && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={t("editTooltip")}
                                aria-label={t("editAria", { name: user.name })}
                                onClick={() => setEditingUser(user)}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={t("roleTooltip")}
                                aria-label={t("roleAria", { name: user.name })}
                                onClick={() => setRoleTargetUser(user)}
                              >
                                <Shield className="size-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title={
                                  user.isActive ? t("deactivateTooltip") : t("activateTooltip")
                                }
                                aria-label={
                                  user.isActive
                                    ? t("deactivateAria", { name: user.name })
                                    : t("activateAria", { name: user.name })
                                }
                                className={
                                  user.isActive
                                    ? "text-destructive hover:text-destructive"
                                    : "text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                                }
                                onClick={() => {
                                  setToggleError(null)
                                  setToggleTargetUser(user)
                                }}
                              >
                                {user.isActive ? (
                                  <UserX className="size-3.5" aria-hidden="true" />
                                ) : (
                                  <UserCheck className="size-3.5" aria-hidden="true" />
                                )}
                              </Button>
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
                itemLabel={tCommon("items.users")}
              />
            )}
          </>
        )}
      </div>

      <UserCreateDialog open={createOpen} onOpenChange={setCreateOpen} />

      <UserEditDialog
        user={editingUser}
        open={Boolean(editingUser)}
        onOpenChange={(next) => {
          if (!next) setEditingUser(null)
        }}
      />

      <UserRoleDialog
        user={roleTargetUser}
        open={Boolean(roleTargetUser)}
        onOpenChange={(next) => {
          if (!next) setRoleTargetUser(null)
        }}
      />

      <AlertDialog
        open={Boolean(toggleTargetUser)}
        onOpenChange={(next) => {
          if (!next && !updateMutation.isPending) {
            setToggleTargetUser(null)
            setToggleError(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggleTargetUser?.isActive ? t("deactivateTitle") : t("activateTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggleTargetUser?.isActive
                ? t("deactivateDesc", { name: toggleTargetUser?.name ?? "" })
                : t("activateDesc", { name: toggleTargetUser?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {toggleError && (
            <p role="alert" className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
              {toggleError}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateMutation.isPending}>
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={updateMutation.isPending}
              onClick={(event) => {
                event.preventDefault()
                void handleConfirmToggleStatus()
              }}
              className={
                toggleTargetUser?.isActive
                  ? "text-destructive-foreground bg-destructive hover:bg-destructive/90"
                  : undefined
              }
            >
              {updateMutation.isPending
                ? tCommon("processing")
                : toggleTargetUser?.isActive
                  ? t("deactivateButton")
                  : t("activateButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
