/**
 * Static enum option constants for employee domain.
 * Departments, positions, and projects are fetched dynamically from the API.
 */

export const EMPLOYEE_STATUS_OPTIONS = [
  { value: "active", label: "Aktif" },
  { value: "on_leave", label: "Cuti" },
  { value: "inactive", label: "Nonaktif" },
] as const

export const EMPLOYEE_IS_MANAGER_OPTIONS = [
  { value: "true", label: "Manajer" },
  { value: "false", label: "Non-Manajer" },
] as const
