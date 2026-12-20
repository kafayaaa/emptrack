"use client"

import * as React from "react"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { cn } from "cn"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

import { EMPLOYEE_STATUS_OPTIONS } from "../constants"
import { useDepartments, usePositions } from "@/features/master-data/hooks/use-master-data"
import { ProjectCombobox } from "@/features/master-data/components/project-combobox"
import { EmployeePickerCombobox } from "./employee-picker-combobox"
import {
  createEmployeeFormSchema,
  defaultEmployeeFormValues,
  type EmployeeFormValues,
  type EmployeeFormInput,
} from "../schema/employee-form.schema"
import { useDebounce } from "@/hooks/use-debounce"
import { applyServerValidationErrors } from "@/lib/form"
import { checkEmployeeEmailUnique } from "../api/employees.api"
import type { Employee } from "../types"

const EMAIL_CHECK_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const EMPLOYEE_FORM_FIELDS = [
  "employeeNumber",
  "fullName",
  "email",
  "phone",
  "department",
  "position",
  "status",
  "hireDate",
  "isManager",
  "managerId",
  "projectId",
] as const

export const EMPLOYEE_FIELD_ALIASES = {
  departmentId: "department",
  positionId: "position",
} as const

export const EMPLOYEE_CODE_FIELD_MAP = {
  EMAIL_ALREADY_EXISTS: "email",
} as const

export interface EmailCheckState {
  email: string
  isUnique: boolean
}

/**
 * Menghitung status keunikan email yang bebas race/stale state:
 * hasil cek asinkron hanya berlaku jika alamat emailnya persis sama dengan input saat ini.
 */
export function resolveEmailUniquenessState(params: {
  currentEmail: string
  initialEmail?: string | null
  debouncedEmail: string
  checkingEmail: string | null
  checkResult: EmailCheckState | null
}): {
  isSameAsInitialEmail: boolean
  isEmailFormatValid: boolean
  isCheckingEmail: boolean
  isEmailUnique: boolean | null
} {
  const normalizedCurrent = params.currentEmail.trim().toLowerCase()
  const normalizedInitial = (params.initialEmail ?? "").trim().toLowerCase()
  const normalizedDebounced = params.debouncedEmail.trim().toLowerCase()

  const isSameAsInitialEmail = Boolean(normalizedInitial && normalizedCurrent === normalizedInitial)
  const isEmailFormatValid = EMAIL_CHECK_FORMAT_REGEX.test(normalizedCurrent)
  const isCheckingEmail =
    !isSameAsInitialEmail &&
    isEmailFormatValid &&
    params.checkingEmail === normalizedDebounced &&
    normalizedDebounced === normalizedCurrent

  const isEmailUnique = isSameAsInitialEmail
    ? true
    : isEmailFormatValid && params.checkResult?.email === normalizedCurrent
      ? params.checkResult.isUnique
      : null

  return {
    isSameAsInitialEmail,
    isEmailFormatValid,
    isCheckingEmail,
    isEmailUnique,
  }
}

export interface EmployeeFormProps {
  /**
   * Data awal jika form digunakan untuk mode Edit.
   */
  initialData?: Partial<Employee> | null
  /**
   * Callback ketika form berhasil divalidasi dan disubmit.
   */
  onSubmit: (values: EmployeeFormValues) => Promise<void> | void
  /**
   * Callback ketika tombol Batal diklik.
   */
  onCancel?: () => void
  /**
   * Status loading / pending saat proses simpan sedang berjalan.
   */
  isSubmitting?: boolean
  /**
   * CSS class tambahan untuk wrapper form.
   */
  className?: string
}

/**
 * Komponen formulir karyawan dengan validasi Zod dan integrasi react-hook-form (shadcn Form).
 * Mendukung mode Tambah (Create) dan Edit serta penyesuaian posisi secara dinamis sesuai departemen.
 */
export function EmployeeForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting = false,
  className,
}: EmployeeFormProps) {
  const isEditMode = Boolean(initialData?.id)

  const defaultValues: EmployeeFormInput = React.useMemo(() => {
    if (!initialData) return defaultEmployeeFormValues

    return {
      employeeNumber: initialData.employeeNumber ?? "",
      fullName: initialData.fullName ?? "",
      email: initialData.email ?? "",
      phone: initialData.phone ?? "",
      department: initialData.department ?? "",
      position: initialData.position ?? "",
      status: (initialData.status as "active" | "on_leave" | "inactive") ?? "active",
      hireDate: initialData.hireDate ?? defaultEmployeeFormValues.hireDate,
      isManager: initialData.isManager ?? false,
      managerId: initialData.managerId ?? null,
      projectId: initialData.projectId ?? "",
    }
  }, [initialData])

  const formSchema = React.useMemo(
    () => createEmployeeFormSchema(initialData?.id),
    [initialData?.id],
  )

  const form = useForm<EmployeeFormInput, unknown, EmployeeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: "onTouched",
    reValidateMode: "onChange",
  })

  // Ambil master data departemen & posisi secara dinamis dari API
  const selectedDepartment = useWatch({
    control: form.control,
    name: "department",
  })

  const {
    data: departmentsData,
    isLoading: isLoadingDepartments,
    isError: isDepartmentsError,
  } = useDepartments({ page: 1, pageSize: 100 })

  const departments = React.useMemo(() => departmentsData?.data ?? [], [departmentsData?.data])

  const selectedDepartmentRecord = React.useMemo(
    () => departments.find((dept) => dept.name === selectedDepartment) ?? null,
    [departments, selectedDepartment],
  )

  const {
    data: positionsData,
    isLoading: isLoadingPositions,
    isError: isPositionsError,
  } = usePositions(
    {
      page: 1,
      pageSize: 100,
      ...(selectedDepartmentRecord ? { departmentId: selectedDepartmentRecord.id } : {}),
    },
    { enabled: Boolean(selectedDepartmentRecord) || !selectedDepartment },
  )

  const availablePositions = React.useMemo(() => {
    const uniqueTitles = new Set<string>()
    for (const pos of positionsData?.data ?? []) {
      uniqueTitles.add(pos.title)
    }
    return Array.from(uniqueTitles)
  }, [positionsData?.data])

  // Pantau input email untuk validasi asinkron dengan debounce & guard race/stale state
  const currentEmail = useWatch({
    control: form.control,
    name: "email",
  })
  const normalizedCurrentEmail = (currentEmail ?? "").trim().toLowerCase()
  const debouncedEmail = useDebounce(normalizedCurrentEmail, 400)
  const [checkingEmail, setCheckingEmail] = React.useState<string | null>(null)
  const [emailCheckState, setEmailCheckState] = React.useState<EmailCheckState | null>(null)
  const emailCheckRequestIdRef = React.useRef(0)

  const { isSameAsInitialEmail, isCheckingEmail, isEmailUnique } = resolveEmailUniquenessState({
    currentEmail: normalizedCurrentEmail,
    initialEmail: initialData?.email,
    debouncedEmail,
    checkingEmail,
    checkResult: emailCheckState,
  })
  const isDebouncedFormatValid = EMAIL_CHECK_FORMAT_REGEX.test(debouncedEmail)

  React.useEffect(() => {
    if (
      form.formState.errors.email?.type === "manual" &&
      (isSameAsInitialEmail || emailCheckState?.email !== normalizedCurrentEmail)
    ) {
      form.clearErrors("email")
    }
  }, [emailCheckState?.email, form, isSameAsInitialEmail, normalizedCurrentEmail])

  React.useEffect(() => {
    if (!isDebouncedFormatValid || isSameAsInitialEmail) {
      emailCheckRequestIdRef.current += 1
      return
    }

    const controller = new AbortController()
    const targetEmail = debouncedEmail
    const requestId = ++emailCheckRequestIdRef.current

    Promise.resolve().then(() => {
      if (controller.signal.aborted || requestId !== emailCheckRequestIdRef.current) return
      setCheckingEmail(targetEmail)

      checkEmployeeEmailUnique(targetEmail, initialData?.id, { signal: controller.signal })
        .then((unique) => {
          if (controller.signal.aborted || requestId !== emailCheckRequestIdRef.current) return
          setEmailCheckState({ email: targetEmail, isUnique: unique })

          const latestEmail = (form.getValues("email") ?? "").trim().toLowerCase()
          if (latestEmail !== targetEmail) return

          if (!unique) {
            form.setError("email", {
              type: "manual",
              message: "Email sudah digunakan oleh karyawan lain",
            })
          } else if (form.formState.errors.email?.type === "manual") {
            form.clearErrors("email")
          }
        })
        .catch((error) => {
          // Abaikan AbortError / pembatalan request agar tidak mereset state yang sedang berjalan
          if (
            error instanceof Error &&
            (error.name === "AbortError" || error.message.includes("aborted"))
          ) {
            return
          }
          // Abaikan error jaringan lainnya saat async check agar tidak memblokir pengetikan
        })
        .finally(() => {
          if (!controller.signal.aborted && requestId === emailCheckRequestIdRef.current) {
            setCheckingEmail((prev) => (prev === targetEmail ? null : prev))
          }
        })
    })

    return () => {
      controller.abort()
    }
  }, [debouncedEmail, initialData?.id, isSameAsInitialEmail, isDebouncedFormatValid, form])

  const handleValid = async (values: EmployeeFormValues) => {
    // Jika hasil pemeriksaan untuk email aktif saat ini menunjukkan duplikat, cegah submit
    if (isEmailUnique === false) {
      form.setError("email", {
        type: "manual",
        message: "Email sudah digunakan oleh karyawan lain",
      })
      return
    }

    try {
      await onSubmit(values)
    } catch (err) {
      const mapping = applyServerValidationErrors(err, form.setError, {
        allowedFields: EMPLOYEE_FORM_FIELDS,
        fieldAliases: EMPLOYEE_FIELD_ALIASES,
        codeFieldMap: EMPLOYEE_CODE_FIELD_MAP,
      })

      if (mapping.mappedCount === 0 || mapping.unmappedMessages.length > 0) {
        const description =
          mapping.unmappedMessages.length > 0
            ? mapping.unmappedMessages.join(" ")
            : err instanceof Error
              ? err.message
              : "Terjadi kesalahan pada sistem saat menyimpan data."

        toast.error("Gagal Menyimpan Data Karyawan", { description })
      }
    }
  }

  const handleInvalid = (errors: FieldErrors<EmployeeFormInput>) => {
    const errorCount = Object.keys(errors).length
    toast.error("Validasi Formulir Gagal", {
      description: `Terdapat ${errorCount} kolom yang belum terisi dengan benar. Mohon periksa kolom bertanda merah.`,
    })
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleValid, handleInvalid)}
        className={cn("space-y-8", className)}
        noValidate
      >
        {/* Seksi 1: Data Identitas & Kontak */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">Informasi Pribadi & Kontak</h3>
            <p className="text-sm text-muted-foreground">
              Identitas dasar karyawan dan kontak yang dapat dihubungi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="employeeNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nomor Pegawai</FormLabel>
                  <FormControl>
                    <Input placeholder="misal: EMP-00123" disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama Lengkap</FormLabel>
                  <FormControl>
                    <Input placeholder="misal: Budi Santoso" disabled={isSubmitting} {...field} />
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
                  <div className="flex items-center justify-between">
                    <FormLabel>Email Perusahaan</FormLabel>
                    {isCheckingEmail && (
                      <span
                        className="flex items-center gap-1 text-xs text-muted-foreground"
                        data-testid="email-checking-indicator"
                      >
                        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                        <span>Memeriksa ketersediaan...</span>
                      </span>
                    )}
                    {!isCheckingEmail && isEmailUnique === true && debouncedEmail && (
                      <span
                        className="text-xs font-medium text-emerald-600 dark:text-emerald-400"
                        data-testid="email-available-indicator"
                      >
                        ✓ Email tersedia
                      </span>
                    )}
                  </div>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="budi.santoso@perusahaan.com"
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
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nomor Telepon</FormLabel>
                  <FormControl>
                    <Input
                      type="tel"
                      placeholder="+62 812-3456-7890"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Seksi 2: Penempatan & Pekerjaan */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">Pekerjaan & Penempatan</h3>
            <p className="text-sm text-muted-foreground">
              Departemen, jabatan, dan status operasional kerja karyawan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="department"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Departemen</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => {
                      const nextDept = val ?? ""
                      if (nextDept !== field.value) {
                        form.setValue("position", "", { shouldValidate: false })
                      }
                      field.onChange(nextDept)
                    }}
                    disabled={isSubmitting || isLoadingDepartments}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full" data-testid="employee-department-select">
                        <SelectValue
                          placeholder={
                            isLoadingDepartments ? "Memuat departemen..." : "Pilih Departemen"
                          }
                        >
                          {(val) =>
                            val ||
                            (isLoadingDepartments ? "Memuat departemen..." : "Pilih Departemen")
                          }
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.name}>
                          {dept.name}
                        </SelectItem>
                      ))}
                      {field.value && !departments.some((d) => d.name === field.value) && (
                        <SelectItem value={field.value}>{field.value}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  {isDepartmentsError && (
                    <FormDescription className="text-destructive">
                      Gagal memuat daftar departemen dari server.
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="position"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Posisi / Jabatan</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val ?? "")}
                    disabled={isSubmitting || isLoadingPositions}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full" data-testid="employee-position-select">
                        <SelectValue
                          placeholder={isLoadingPositions ? "Memuat posisi..." : "Pilih Posisi"}
                        >
                          {(val) =>
                            val || (isLoadingPositions ? "Memuat posisi..." : "Pilih Posisi")
                          }
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availablePositions.map((pos) => (
                        <SelectItem key={pos} value={pos}>
                          {pos}
                        </SelectItem>
                      ))}
                      {field.value && !availablePositions.includes(field.value) && (
                        <SelectItem value={field.value}>{field.value}</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  {isPositionsError && (
                    <FormDescription className="text-destructive">
                      Gagal memuat daftar posisi dari server.
                    </FormDescription>
                  )}
                  {!isLoadingPositions &&
                    !isPositionsError &&
                    selectedDepartment &&
                    availablePositions.length === 0 && (
                      <FormDescription>
                        Belum ada posisi untuk departemen {selectedDepartment}. Tambahkan di menu
                        Master Data → Positions.
                      </FormDescription>
                    )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status Karyawan</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val) => field.onChange(val ?? "active")}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih Status">
                          {(val) => {
                            const option = EMPLOYEE_STATUS_OPTIONS.find((opt) => opt.value === val)
                            return option ? option.label : "Pilih Status"
                          }}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {EMPLOYEE_STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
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
              name="hireDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tanggal Mulai Kerja</FormLabel>
                  <FormControl>
                    <Input type="date" disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="projectId"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Proyek</FormLabel>
                  <FormControl>
                    <ProjectCombobox
                      value={field.value || null}
                      initialProject={initialData?.project ?? null}
                      onValueChange={(nextId) => field.onChange(nextId ?? "")}
                      placeholder="Cari kode atau nama proyek..."
                      ariaLabel="Pilih proyek karyawan"
                      disabled={isSubmitting}
                      data-testid="employee-project-combobox"
                    />
                  </FormControl>
                  <FormDescription>
                    Cari berdasarkan kode proyek atau nama proyek aktif yang ditugaskan.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Seksi 3: Struktur Organisasi */}
        <div className="space-y-4">
          <div className="border-b pb-2">
            <h3 className="text-base font-semibold text-foreground">Struktur Organisasi</h3>
            <p className="text-sm text-muted-foreground">
              Pengaturan hierarki dan wewenang manajerial.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="isManager"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-y-0 space-x-3 rounded-2xl border border-border/60 bg-card p-4">
                  <FormControl>
                    <input
                      type="checkbox"
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked)}
                      disabled={isSubmitting}
                      className="mt-1 h-4 w-4 rounded border-input text-primary focus:ring-ring"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="cursor-pointer">Tingkat Manajer</FormLabel>
                    <FormDescription>
                      Aktifkan jika karyawan ini menjabat sebagai pimpinan tim / manajer
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="managerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Atasan Langsung / Manajer (Opsional)</FormLabel>
                  <FormControl>
                    <EmployeePickerCombobox
                      value={field.value ?? null}
                      initialEmployee={initialData?.manager ?? null}
                      onlyManagers={true}
                      status="active"
                      excludeId={initialData?.id}
                      onValueChange={(nextId) => field.onChange(nextId)}
                      placeholder="Cari nama manajer aktif..."
                      ariaLabel="Pilih manajer karyawan"
                      clearAriaLabel="Hapus pilihan manajer"
                      disabled={isSubmitting}
                      data-testid="employee-manager-combobox"
                    />
                  </FormControl>
                  <FormDescription>
                    Kosongkan jika karyawan ini adalah pimpinan tertinggi tanpa atasan langsung.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Tombol Aksi */}
        <div className="flex items-center justify-end gap-3 pt-4">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Batal
            </Button>
          )}

          <Button type="submit" disabled={isSubmitting || isCheckingEmail} aria-busy={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? "Menyimpan..." : isEditMode ? "Simpan Perubahan" : "Tambah Karyawan"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
