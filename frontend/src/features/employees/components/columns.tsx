"use client"

import Link from "next/link"
import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DataTableColumnHeader,
  type ColumnSortable,
  type dataTableFeatures,
} from "@/components/shared/data-table"
import { useFormatters } from "@/i18n"
import type { Employee } from "../types"
import { usePrefetchEmployee } from "../hooks"
import { EmployeeStatusBadge } from "./employee-status-badge"

export const EMPLOYEE_COLUMN_LABELS: Record<string, string> = {
  select: "Select",
  employeeNumber: "Employee ID",
  fullName: "Full Name",
  department: "Department",
  position: "Position",
  status: "Status",
  hireDate: "Hire Date",
}

export function getEmployeeColumnLabel(columnId: string): string {
  return EMPLOYEE_COLUMN_LABELS[columnId] ?? columnId
}

export function useEmployeeColumnLabel() {
  const t = useTranslations("employees.columns")
  return (columnId: string): string => {
    if (
      columnId === "select" ||
      columnId === "employeeNumber" ||
      columnId === "fullName" ||
      columnId === "department" ||
      columnId === "position" ||
      columnId === "status" ||
      columnId === "hireDate"
    ) {
      return t(columnId)
    }
    return EMPLOYEE_COLUMN_LABELS[columnId] ?? columnId
  }
}

function EmployeeColumnHeader({
  column,
  columnKey,
}: {
  column: ColumnSortable
  columnKey: "employeeNumber" | "fullName" | "department" | "position" | "status" | "hireDate"
}) {
  const t = useTranslations("employees.columns")
  return <DataTableColumnHeader column={column} title={t(columnKey)} />
}

function EmployeeSelectAllCheckbox({
  checked,
  indeterminate,
  onCheckedChange,
}: {
  checked: boolean
  indeterminate: boolean
  onCheckedChange: (value: boolean) => void
}) {
  const tCommon = useTranslations("common")
  return (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={checked}
        indeterminate={indeterminate}
        onCheckedChange={(value) => onCheckedChange(!!value)}
        aria-label={tCommon("selectAllPageRows")}
        data-testid="select-all-checkbox"
      />
    </div>
  )
}

function EmployeeRowCheckbox({
  id,
  fullName,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string
  fullName: string
  checked: boolean
  disabled: boolean
  onCheckedChange: (value: boolean) => void
}) {
  const t = useTranslations("employees.mobile")
  return (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(!!value)}
        aria-label={t("selectAria", { name: fullName })}
        data-testid={`select-row-checkbox-${id}`}
      />
    </div>
  )
}

function EmployeePositionCell({ position, isManager }: { position: string; isManager: boolean }) {
  const t = useTranslations("employees")
  return (
    <div className="flex items-center gap-1.5">
      <span>{position}</span>
      {isManager && (
        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
          {t("managerBadge")}
        </Badge>
      )}
    </div>
  )
}

function EmployeeHireDateCell({ hireDate }: { hireDate: string }) {
  const { formatDate } = useFormatters()
  return <span className="text-muted-foreground">{formatDate(hireDate)}</span>
}

export function EmployeeNameCell({ employee }: { employee: Employee }) {
  const { prefetchEmployee } = usePrefetchEmployee()

  return (
    <div className="flex flex-col gap-0.5">
      <Link
        href={`/employees/${employee.id}`}
        onMouseEnter={() => prefetchEmployee(employee.id)}
        onFocus={() => prefetchEmployee(employee.id)}
        className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
      >
        {employee.fullName}
      </Link>
      <span className="text-xs text-muted-foreground">{employee.email}</span>
    </div>
  )
}

const columnHelper = createColumnHelper<typeof dataTableFeatures, Employee>()

export interface GetEmployeeColumnsOptions {
  canSelect?: boolean
}

export const employeeColumns = columnHelper.columns([
  columnHelper.display({
    id: "select",
    header: ({ table }) => (
      <EmployeeSelectAllCheckbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      />
    ),
    cell: ({ row }) => (
      <EmployeeRowCheckbox
        id={row.original.id}
        fullName={row.original.fullName}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  }),
  columnHelper.accessor("employeeNumber", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="employeeNumber" />,
    cell: (info) => (
      <span className="font-mono text-xs font-semibold text-foreground">{info.getValue()}</span>
    ),
    enableSorting: true,
  }),
  columnHelper.accessor("fullName", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="fullName" />,
    cell: (info) => <EmployeeNameCell employee={info.row.original} />,
    enableSorting: true,
  }),
  columnHelper.accessor("department", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="department" />,
    cell: (info) => <span>{info.getValue()}</span>,
    enableSorting: true,
  }),
  columnHelper.accessor("position", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="position" />,
    cell: (info) => (
      <EmployeePositionCell position={info.getValue()} isManager={info.row.original.isManager} />
    ),
    enableSorting: true,
  }),
  columnHelper.accessor("status", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="status" />,
    cell: (info) => <EmployeeStatusBadge status={info.getValue()} />,
    enableSorting: true,
  }),
  columnHelper.accessor("hireDate", {
    header: ({ column }) => <EmployeeColumnHeader column={column} columnKey="hireDate" />,
    cell: (info) => <EmployeeHireDateCell hireDate={info.getValue()} />,
    enableSorting: true,
  }),
])

export function getEmployeeColumns({ canSelect = true }: GetEmployeeColumnsOptions = {}) {
  return canSelect ? employeeColumns : employeeColumns.filter((column) => column.id !== "select")
}
