import { z } from "zod"
import { isValidCalendarDate } from "@/lib/date"

export interface EmployeeFormValidationMessages {
  employeeNumberMin: string
  employeeNumberMax: string
  employeeNumberFormat: string
  fullNameMin: string
  fullNameMax: string
  fullNameFormat: string
  employeeEmailRequired: string
  employeeEmailFormat: string
  emailMax: string
  phoneMin: string
  phoneMax: string
  phoneFormat: string
  departmentRequired: string
  departmentMax: string
  positionRequired: string
  positionMax: string
  employeeStatusRequired: string
  hireDateRequired: string
  dateFormat: string
  hireDateInvalid: string
  managerIdMax: string
  managerIdHidden: string
  managerIdPositive: string
  selfManager: string
  projectRequired: string
  projectIdMax: string
  projectIdPositive: string
}

const DEFAULT_EMPLOYEE_FORM_MESSAGES: EmployeeFormValidationMessages = {
  employeeNumberMin: "Nomor pegawai minimal 3 karakter",
  employeeNumberMax: "Nomor pegawai maksimal 30 karakter",
  employeeNumberFormat:
    "Format nomor pegawai hanya boleh berisi huruf, angka, dan tanda hubung (contoh: EMP-00123)",
  fullNameMin: "Nama lengkap minimal 2 karakter",
  fullNameMax: "Nama lengkap maksimal 150 karakter",
  fullNameFormat:
    "Nama lengkap hanya boleh berisi huruf, spasi, atau tanda baca nama (titik, koma, petik)",
  employeeEmailRequired: "Email perusahaan wajib diisi",
  employeeEmailFormat: "Format email tidak valid (contoh: nama@perusahaan.com)",
  emailMax: "Email maksimal 255 karakter",
  phoneMin: "Nomor telepon minimal 9 digit",
  phoneMax: "Nomor telepon maksimal 30 digit",
  phoneFormat: "Format nomor telepon tidak valid (contoh: +62 812-3456-7890 atau 08123456789)",
  departmentRequired: "Departemen wajib dipilih",
  departmentMax: "Departemen maksimal 255 karakter",
  positionRequired: "Posisi / jabatan wajib dipilih",
  positionMax: "Posisi maksimal 255 karakter",
  employeeStatusRequired: "Status karyawan wajib dipilih",
  hireDateRequired: "Tanggal mulai kerja wajib diisi",
  dateFormat: "Format tanggal harus YYYY-MM-DD",
  hireDateInvalid: "Tanggal mulai kerja tidak valid atau melebihi 1 tahun ke depan",
  managerIdMax: "ID Manajer maksimal 20 digit",
  managerIdHidden: "ID Manajer tidak boleh mengandung karakter null atau tersembunyi",
  managerIdPositive: "ID Manajer harus berupa angka positif (contoh: 1)",
  selfManager: "Karyawan tidak boleh menjadi manajer untuk dirinya sendiri",
  projectRequired: "Proyek wajib dipilih",
  projectIdMax: "Project ID maksimal 20 digit",
  projectIdPositive: "Project ID harus berupa angka positif (contoh: 1)",
}

function buildBaseEmployeeFormSchema(messages?: Partial<EmployeeFormValidationMessages>) {
  const m = { ...DEFAULT_EMPLOYEE_FORM_MESSAGES, ...messages }

  return z.object({
    employeeNumber: z
      .string()
      .trim()
      .min(3, m.employeeNumberMin)
      .max(30, m.employeeNumberMax)
      .regex(/^[A-Za-z0-9-]+$/, m.employeeNumberFormat),
    fullName: z
      .string()
      .trim()
      .min(2, m.fullNameMin)
      .max(150, m.fullNameMax)
      .regex(/^[\p{L}\p{M}\s.,'`-]+$/u, m.fullNameFormat),
    email: z
      .string()
      .trim()
      .min(1, m.employeeEmailRequired)
      .email(m.employeeEmailFormat)
      .max(255, m.emailMax),
    phone: z
      .string()
      .trim()
      .min(9, m.phoneMin)
      .max(30, m.phoneMax)
      .regex(/^(?:\+?[1-9]\d{0,3}|0)[0-9\s\-()]{7,18}$/, m.phoneFormat),
    department: z.string().trim().min(1, m.departmentRequired).max(255, m.departmentMax),
    position: z.string().trim().min(1, m.positionRequired).max(255, m.positionMax),
    status: z.enum(["active", "on_leave", "inactive"], {
      error: m.employeeStatusRequired,
    }),
    hireDate: z
      .string()
      .trim()
      .min(1, m.hireDateRequired)
      .regex(/^\d{4}-\d{2}-\d{2}$/, m.dateFormat)
      .refine(
        (dateStr) => {
          if (!isValidCalendarDate(dateStr)) return false
          const date = new Date(dateStr)
          const year = date.getFullYear()
          if (year < 1970) return false
          // Batas maksimal: tidak lebih dari 1 tahun ke depan
          const maxFutureDate = new Date()
          maxFutureDate.setFullYear(maxFutureDate.getFullYear() + 1)
          return date <= maxFutureDate
        },
        {
          message: m.hireDateInvalid,
        },
      ),
    isManager: z.boolean().default(false),
    managerId: z
      .string()
      .trim()
      .max(20, m.managerIdMax)
      .refine(
        (val) => !val || (!val.includes("\0") && !/[\u200B-\u200D\uFEFF]/.test(val)),
        m.managerIdHidden,
      )
      .refine((val) => !val || /^[1-9]\d*$/.test(val), m.managerIdPositive)
      .nullable()
      .optional()
      .transform((val) => (val === "" || !val ? null : val)),
    projectId: z
      .string()
      .trim()
      .min(1, m.projectRequired)
      .max(20, m.projectIdMax)
      .regex(/^[1-9]\d*$/, m.projectIdPositive),
  })
}

/**
 * Factory schema validasi formulir karyawan agar validasi self-manager
 * membandingkan `managerId` dengan `employee.id` pada mode Edit.
 * Validasi relasi departemen–posisi dilakukan secara dinamis terhadap master data API
 * di UI serta secara otoritatif oleh backend Laravel.
 */
export function createEmployeeFormSchema(
  currentEmployeeId?: string,
  messages?: Partial<EmployeeFormValidationMessages>,
) {
  const selfManagerMessage = messages?.selfManager ?? DEFAULT_EMPLOYEE_FORM_MESSAGES.selfManager
  return buildBaseEmployeeFormSchema(messages).superRefine((data, ctx) => {
    if (currentEmployeeId && data.managerId && data.managerId.trim() === currentEmployeeId.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["managerId"],
        message: selfManagerMessage,
      })
    }
  })
}

export const employeeFormSchema = createEmployeeFormSchema()

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>
export type EmployeeFormInput = z.input<typeof employeeFormSchema>

export function createDefaultEmployeeFormValues(): EmployeeFormInput {
  return {
    employeeNumber: "",
    fullName: "",
    email: "",
    phone: "",
    department: "",
    position: "",
    status: "active",
    hireDate: new Date().toISOString().split("T")[0],
    isManager: false,
    managerId: null,
    projectId: "",
  }
}

/**
 * @deprecated Gunakan `createDefaultEmployeeFormValues()` agar `hireDate` selalu memakai tanggal hari ini.
 */
export const defaultEmployeeFormValues: EmployeeFormInput = createDefaultEmployeeFormValues()
