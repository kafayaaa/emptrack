import { z } from "zod"
import { isValidCalendarDate } from "@/lib/date"

const baseEmployeeFormSchema = z.object({
  employeeNumber: z
    .string()
    .trim()
    .min(3, "Nomor pegawai minimal 3 karakter")
    .max(30, "Nomor pegawai maksimal 30 karakter")
    .regex(
      /^[A-Za-z0-9-]+$/,
      "Format nomor pegawai hanya boleh berisi huruf, angka, dan tanda hubung (contoh: EMP-00123)",
    ),
  fullName: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(150, "Nama lengkap maksimal 150 karakter")
    .regex(
      /^[\p{L}\p{M}\s.,'`-]+$/u,
      "Nama lengkap hanya boleh berisi huruf, spasi, atau tanda baca nama (titik, koma, petik)",
    ),
  email: z
    .string()
    .trim()
    .min(1, "Email perusahaan wajib diisi")
    .email("Format email tidak valid (contoh: nama@perusahaan.com)")
    .max(255, "Email maksimal 255 karakter"),
  phone: z
    .string()
    .trim()
    .min(9, "Nomor telepon minimal 9 digit")
    .max(30, "Nomor telepon maksimal 30 digit")
    .regex(
      /^(?:\+?[1-9]\d{0,3}|0)[0-9\s\-()]{7,18}$/,
      "Format nomor telepon tidak valid (contoh: +62 812-3456-7890 atau 08123456789)",
    ),
  department: z
    .string()
    .trim()
    .min(1, "Departemen wajib dipilih")
    .max(255, "Departemen maksimal 255 karakter"),
  position: z
    .string()
    .trim()
    .min(1, "Posisi / jabatan wajib dipilih")
    .max(255, "Posisi maksimal 255 karakter"),
  status: z.enum(["active", "on_leave", "inactive"], {
    error: "Status karyawan wajib dipilih",
  }),
  hireDate: z
    .string()
    .trim()
    .min(1, "Tanggal mulai kerja wajib diisi")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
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
        message: "Tanggal mulai kerja tidak valid atau melebihi 1 tahun ke depan",
      },
    ),
  isManager: z.boolean().default(false),
  managerId: z
    .string()
    .trim()
    .max(20, "ID Manajer maksimal 20 digit")
    .refine(
      (val) => !val || (!val.includes("\0") && !/[\u200B-\u200D\uFEFF]/.test(val)),
      "ID Manajer tidak boleh mengandung karakter null atau tersembunyi",
    )
    .refine(
      (val) => !val || /^[1-9]\d*$/.test(val),
      "ID Manajer harus berupa angka positif (contoh: 1)",
    )
    .nullable()
    .optional()
    .transform((val) => (val === "" || !val ? null : val)),
  projectId: z
    .string()
    .trim()
    .min(1, "Proyek wajib dipilih")
    .max(20, "Project ID maksimal 20 digit")
    .regex(/^[1-9]\d*$/, "Project ID harus berupa angka positif (contoh: 1)"),
})

/**
 * Factory schema validasi formulir karyawan agar validasi self-manager
 * membandingkan `managerId` dengan `employee.id` pada mode Edit.
 * Validasi relasi departemen–posisi dilakukan secara dinamis terhadap master data API
 * di UI serta secara otoritatif oleh backend Laravel.
 */
export function createEmployeeFormSchema(currentEmployeeId?: string) {
  return baseEmployeeFormSchema.superRefine((data, ctx) => {
    if (currentEmployeeId && data.managerId && data.managerId.trim() === currentEmployeeId.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["managerId"],
        message: "Karyawan tidak boleh menjadi manajer untuk dirinya sendiri",
      })
    }
  })
}

export const employeeFormSchema = createEmployeeFormSchema()

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>
export type EmployeeFormInput = z.input<typeof employeeFormSchema>

export const defaultEmployeeFormValues: EmployeeFormInput = {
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
