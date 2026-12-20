"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DataTableSelectFilter } from "@/components/shared/data-table"
import { PERMISSIONS, usePermission } from "@/features/auth"
import { ProjectCombobox } from "@/features/master-data/components/project-combobox"
import { useDepartments, usePositions } from "@/features/master-data/hooks/use-master-data"
import { EMPLOYEE_IS_MANAGER_OPTIONS, EMPLOYEE_STATUS_OPTIONS } from "../constants"

export interface EmployeeFiltersState {
  department?: string
  position?: string
  status?: string
  projectId?: string
  isManager?: string
}

export interface EmployeeFiltersProps {
  /**
   * Current filter values.
   */
  filters: EmployeeFiltersState
  /**
   * Callback fired when any filter value changes.
   */
  onFiltersChange: (filters: EmployeeFiltersState) => void
  /**
   * Optional callback to reset all filters to default.
   */
  onResetFilters?: () => void
  /**
   * Additional wrapper className.
   */
  className?: string
}

/**
 * Filter dropdown bar for employees (Department, Position, Status, Project, Manager Role).
 * Master-data options are fetched dynamically from the API and gated by RBAC permissions.
 */
export function EmployeeFilters({
  filters,
  onFiltersChange,
  onResetFilters,
  className,
}: EmployeeFiltersProps) {
  const { department, position, status, projectId, isManager } = filters

  const canViewDepartments = usePermission(PERMISSIONS.departmentsView)
  const canViewPositions = usePermission(PERMISSIONS.positionsView)
  const canViewProjects = usePermission(PERMISSIONS.projectsView)

  const { data: departmentsData } = useDepartments(
    { page: 1, pageSize: 100 },
    { enabled: canViewDepartments },
  )

  const departmentRecords = React.useMemo(
    () => departmentsData?.data ?? [],
    [departmentsData?.data],
  )

  const selectedDepartmentRecord = React.useMemo(
    () => (department ? (departmentRecords.find((d) => d.name === department) ?? null) : null),
    [department, departmentRecords],
  )

  const { data: positionsData } = usePositions(
    {
      page: 1,
      pageSize: 100,
      ...(selectedDepartmentRecord ? { departmentId: selectedDepartmentRecord.id } : {}),
    },
    { enabled: canViewPositions && (!department || Boolean(selectedDepartmentRecord)) },
  )

  const departmentOptions = React.useMemo(() => {
    const names = departmentRecords.map((d) => d.name)
    if (department && !names.includes(department)) {
      names.push(department)
    }
    return names
  }, [department, departmentRecords])

  const positionOptions = React.useMemo(() => {
    const uniqueTitles = new Set<string>()
    for (const pos of positionsData?.data ?? []) {
      uniqueTitles.add(pos.title)
    }
    if (position && !uniqueTitles.has(position)) {
      uniqueTitles.add(position)
    }
    return Array.from(uniqueTitles)
  }, [position, positionsData?.data])

  const handleDepartmentChange = React.useCallback(
    (nextDept: string) => {
      onFiltersChange({
        ...filters,
        department: nextDept || undefined,
        position: nextDept === department ? position : undefined,
      })
    },
    [department, filters, onFiltersChange, position],
  )

  const handlePositionChange = React.useCallback(
    (nextPos: string) => {
      onFiltersChange({
        ...filters,
        position: nextPos || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const handleStatusChange = React.useCallback(
    (nextStatus: string) => {
      onFiltersChange({
        ...filters,
        status: nextStatus || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const handleProjectChange = React.useCallback(
    (nextProjectId: string | null) => {
      onFiltersChange({
        ...filters,
        projectId: nextProjectId || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const handleIsManagerChange = React.useCallback(
    (nextIsManager: string) => {
      onFiltersChange({
        ...filters,
        isManager: nextIsManager || undefined,
      })
    },
    [filters, onFiltersChange],
  )

  const hasActiveFilters = Boolean(department || position || status || projectId || isManager)

  const handleReset = React.useCallback(() => {
    if (onResetFilters) {
      onResetFilters()
    } else {
      onFiltersChange({
        department: undefined,
        position: undefined,
        status: undefined,
        projectId: undefined,
        isManager: undefined,
      })
    }
  }, [onFiltersChange, onResetFilters])

  return (
    <div
      data-testid="employee-filters-bar"
      className={`flex flex-wrap items-center gap-2 ${className ?? ""}`.trim()}
    >
      {canViewDepartments && (
        <DataTableSelectFilter
          title="Departemen"
          options={departmentOptions}
          value={department}
          onValueChange={handleDepartmentChange}
          ariaLabel="Filter departemen karyawan"
        />
      )}

      {canViewPositions && (
        <DataTableSelectFilter
          title="Posisi"
          options={positionOptions}
          value={position}
          onValueChange={handlePositionChange}
          ariaLabel="Filter posisi karyawan"
        />
      )}

      <DataTableSelectFilter
        title="Status"
        options={EMPLOYEE_STATUS_OPTIONS}
        value={status}
        onValueChange={handleStatusChange}
        ariaLabel="Filter status karyawan"
      />

      {canViewProjects && (
        <ProjectCombobox
          variant="filter"
          filterTitle="Proyek"
          filterAllLabel="Semua Proyek"
          value={projectId ?? null}
          onValueChange={handleProjectChange}
          placeholder="Cari kode atau nama proyek..."
          ariaLabel="Filter proyek karyawan"
          data-testid="employee-filter-project"
        />
      )}

      <DataTableSelectFilter
        title="Peran"
        options={EMPLOYEE_IS_MANAGER_OPTIONS}
        value={isManager}
        onValueChange={handleIsManagerChange}
        ariaLabel="Filter peran manajer karyawan"
      />

      {hasActiveFilters && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleReset}
          className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
          aria-label="Reset semua filter karyawan"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>Reset Filter</span>
        </Button>
      )}
    </div>
  )
}
