"use client"

import * as React from "react"
import { AsyncCombobox, type AsyncComboboxOption } from "@/components/shared/async-combobox"
import { useDebounce } from "@/hooks/use-debounce"
import { useEmployee } from "../hooks/use-employee"
import { useEmployees } from "../hooks/use-employees"
import type { Employee } from "../types"

export interface EmployeePickerComboboxProps {
  value?: string | null
  onValueChange: (value: string | null, employee: Employee | null) => void
  initialEmployee?: {
    id: string
    employeeNumber: string
    fullName: string
    department?: string
    position?: string
  } | null
  onlyManagers?: boolean
  status?: "active" | "on_leave" | "inactive"
  excludeId?: string
  placeholder?: string
  emptyText?: string
  ariaLabel?: string
  clearAriaLabel?: string
  disabled?: boolean
  enabled?: boolean
  "data-testid"?: string
  className?: string
}

const EMPLOYEE_PICKER_PAGE_SIZE = 20

function toOption(employee: {
  id: string
  employeeNumber: string
  fullName: string
  department?: string
  position?: string
}): AsyncComboboxOption {
  const details = [employee.employeeNumber, employee.department, employee.position].filter(Boolean)
  return {
    value: employee.id,
    label: employee.fullName,
    description: details.join(" • "),
  }
}

/**
 * Searchable server-side combobox for selecting an Employee or Manager (reused in EmployeeForm & User dialogs).
 */
export function EmployeePickerCombobox({
  value,
  onValueChange,
  initialEmployee,
  onlyManagers = false,
  status = "active",
  excludeId,
  placeholder,
  emptyText,
  ariaLabel,
  clearAriaLabel = "Hapus pilihan karyawan",
  disabled = false,
  enabled = true,
  "data-testid": testId = "employee-picker-combobox",
  className,
}: EmployeePickerComboboxProps) {
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isOpen, setIsOpen] = React.useState(false)
  const [selectedCache, setSelectedCache] = React.useState<AsyncComboboxOption | null>(() =>
    initialEmployee ? toOption(initialEmployee) : null,
  )

  const trimmedSearch = searchTerm.trim()
  const debouncedSearch = useDebounce(trimmedSearch, 300)

  const {
    data: employeesData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useEmployees(
    {
      page: 1,
      pageSize: EMPLOYEE_PICKER_PAGE_SIZE,
      status,
      ...(onlyManagers ? { isManager: "true" as const } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    },
    { enabled: enabled && isOpen },
  )

  const employees = React.useMemo(() => {
    const raw = employeesData?.data ?? []
    return excludeId ? raw.filter((emp) => emp.id !== excludeId) : raw
  }, [employeesData?.data, excludeId])

  const shouldFetchById = Boolean(
    enabled &&
    value &&
    selectedCache?.value !== value &&
    initialEmployee?.id !== value &&
    !employees.some((emp) => emp.id === value),
  )

  const { data: fetchedEmployee } = useEmployee(value ?? "", { enabled: shouldFetchById })

  const resolvedSelectedOption = React.useMemo<AsyncComboboxOption | null>(() => {
    if (!value) return null
    if (selectedCache?.value === value) return selectedCache
    if (initialEmployee?.id === value) return toOption(initialEmployee)
    const fromList = employees.find((emp) => emp.id === value)
    if (fromList) return toOption(fromList)
    if (fetchedEmployee?.id === value) return toOption(fetchedEmployee)
    return null
  }, [employees, fetchedEmployee, initialEmployee, selectedCache, value])

  const options = React.useMemo(() => employees.map(toOption), [employees])

  const handleValueChange = React.useCallback(
    (nextVal: string | null, option: AsyncComboboxOption | null) => {
      setSelectedCache(option)
      const matched = nextVal ? (employees.find((e) => e.id === nextVal) ?? null) : null
      onValueChange(nextVal, matched)
    },
    [employees, onValueChange],
  )

  const defaultPlaceholder = onlyManagers ? "Cari nama manajer aktif..." : "Cari nama karyawan..."
  const defaultEmptyText = onlyManagers
    ? "Tidak ada manajer aktif yang cocok."
    : "Tidak ada karyawan yang cocok."

  return (
    <AsyncCombobox
      value={value}
      selectedOption={resolvedSelectedOption}
      options={options}
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      onValueChange={handleValueChange}
      onOpenChange={setIsOpen}
      isLoading={isLoading || isFetching || trimmedSearch !== debouncedSearch}
      isError={isError}
      errorMessage={error?.message ?? "Gagal memuat daftar karyawan."}
      onRetry={() => void refetch()}
      totalCount={employeesData?.meta.total}
      placeholder={placeholder ?? defaultPlaceholder}
      emptyText={
        trimmedSearch
          ? `Tidak ada ${onlyManagers ? "manajer" : "karyawan"} dengan nama "${trimmedSearch}".`
          : (emptyText ?? defaultEmptyText)
      }
      ariaLabel={ariaLabel ?? (onlyManagers ? "Pilih manajer" : "Pilih karyawan")}
      listboxLabel={onlyManagers ? "Daftar manajer aktif" : "Daftar karyawan"}
      clearAriaLabel={clearAriaLabel}
      disabled={disabled}
      variant="field"
      data-testid={testId}
      className={className}
    />
  )
}
