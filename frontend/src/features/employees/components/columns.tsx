import Link from "next/link"
import { createColumnHelper } from "@tanstack/react-table"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTableColumnHeader, type dataTableFeatures } from "@/components/shared/data-table"
import { formatDate } from "@/lib/date"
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
      <div className="flex items-center justify-center">
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Pilih semua baris pada halaman ini"
          data-testid="select-all-checkbox"
        />
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={`Pilih karyawan ${row.original.fullName}`}
          data-testid={`select-row-checkbox-${row.original.id}`}
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  }),
  columnHelper.accessor("employeeNumber", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Employee ID" />,
    cell: (info) => (
      <span className="font-mono text-xs font-semibold text-foreground">{info.getValue()}</span>
    ),
    enableSorting: true,
  }),
  columnHelper.accessor("fullName", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Full Name" />,
    cell: (info) => <EmployeeNameCell employee={info.row.original} />,
    enableSorting: true,
  }),
  columnHelper.accessor("department", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Department" />,
    cell: (info) => <span>{info.getValue()}</span>,
    enableSorting: true,
  }),
  columnHelper.accessor("position", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Position" />,
    cell: (info) => {
      const isManager = info.row.original.isManager
      return (
        <div className="flex items-center gap-1.5">
          <span>{info.getValue()}</span>
          {isManager && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
              Manager
            </Badge>
          )}
        </div>
      )
    },
    enableSorting: true,
  }),
  columnHelper.accessor("status", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
    cell: (info) => <EmployeeStatusBadge status={info.getValue()} />,
    enableSorting: true,
  }),
  columnHelper.accessor("hireDate", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Hire Date" />,
    cell: (info) => {
      const hireDate = info.getValue()
      return <span className="text-muted-foreground">{formatDate(hireDate)}</span>
    },
    enableSorting: true,
  }),
])

export function getEmployeeColumns({ canSelect = true }: GetEmployeeColumnsOptions = {}) {
  return canSelect ? employeeColumns : employeeColumns.filter((column) => column.id !== "select")
}
