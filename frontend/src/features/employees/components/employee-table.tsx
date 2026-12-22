"use client"

import * as React from "react"
import { SearchX, Users } from "lucide-react"
import { useTranslations } from "next-intl"
import { DataTable, TableErrorBoundary } from "@/components/shared/data-table"
import { useEmployees, type UseEmployeesOptions } from "../hooks"
import {
  useDataTablePagination,
  useDataTableSorting,
  type UseDataTablePaginationOptions,
  type UseDataTableSortingOptions,
} from "../../../hooks"
import type { ColumnVisibilityState, OnChangeFn, RowSelectionState } from "@tanstack/react-table"
import { EMPLOYEE_SORT_FIELDS, type EmployeeSortField } from "../schema/employee.schema"
import { getEmployeeColumns, useEmployeeColumnLabel } from "./columns"
import { EmployeeMobileCard } from "./employee-mobile-card"
import type { Employee, EmployeeListInputQuery } from "../types"
import { PERMISSIONS, usePermission } from "@/features/auth"

const EMPLOYEE_FILTER_KEYS = [
  "search",
  "department",
  "position",
  "status",
  "projectId",
  "isManager",
] as const

export interface EmployeeTableProps {
  filters?: Omit<EmployeeListInputQuery, "page" | "pageSize">
  paginationOptions?: UseDataTablePaginationOptions
  sortingOptions?: UseDataTableSortingOptions<EmployeeSortField>
  queryOptions?: UseEmployeesOptions
  pageSizeOptions?: number[]
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  showColumnVisibility?: boolean
}

function BaseEmployeeTable({
  filters,
  paginationOptions,
  sortingOptions,
  queryOptions,
  pageSizeOptions = [10, 20, 30, 50, 100],
  columnVisibility,
  onColumnVisibilityChange,
  rowSelection,
  onRowSelectionChange,
  showColumnVisibility = true,
}: EmployeeTableProps) {
  const t = useTranslations("employees")
  const tCommon = useTranslations("common")
  const getColumnLabel = useEmployeeColumnLabel()
  const canDeleteEmployees = usePermission(PERMISSIONS.employeesDelete)
  const columns = React.useMemo(
    () => getEmployeeColumns({ canSelect: canDeleteEmployees }),
    [canDeleteEmployees],
  )

  const {
    pagination,
    onPaginationChange,
    queryParams: paginationParams,
  } = useDataTablePagination({
    defaultPageSize: 10,
    ...paginationOptions,
  })

  const {
    sorting,
    onSortingChange,
    queryParams: sortingParams,
  } = useDataTableSorting<EmployeeSortField>({
    validFields: EMPLOYEE_SORT_FIELDS,
    ...sortingOptions,
  })

  const requestParams: EmployeeListInputQuery = React.useMemo(
    () => ({
      ...filters,
      page: paginationParams.page,
      pageSize: paginationParams.pageSize,
      sortBy: sortingParams.sortBy,
      sortOrder: sortingParams.sortOrder,
    }),
    [
      filters,
      paginationParams.page,
      paginationParams.pageSize,
      sortingParams.sortBy,
      sortingParams.sortOrder,
    ],
  )

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useEmployees(
    requestParams,
    queryOptions,
  )

  const employees = React.useMemo(() => data?.data ?? [], [data?.data])
  const totalRows = data?.meta.total
  const totalPages = data?.meta.totalPages

  const handleRetry = React.useCallback(() => {
    void refetch()
  }, [refetch])

  const hasActiveFilters = Boolean(
    filters &&
    EMPLOYEE_FILTER_KEYS.some((key) => {
      const value = filters[key]
      return value !== undefined && value !== null && String(value).trim() !== ""
    }),
  )

  const renderMobileCard = React.useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (employee: Employee, _index: number, row?: any) => (
      <EmployeeMobileCard
        key={employee.id}
        employee={employee}
        isSelected={canDeleteEmployees ? row?.getIsSelected?.() : false}
        onSelectChange={canDeleteEmployees ? (val) => row?.toggleSelected?.(val) : undefined}
      />
    ),
    [canDeleteEmployees],
  )

  return (
    <TableErrorBoundary
      title={t("error.title")}
      description={t("error.renderDescription")}
      onReset={handleRetry}
    >
      <DataTable
        ariaLabel={t("tableAria")}
        columns={columns}
        data={employees}
        rowCount={totalRows}
        pageCount={totalPages}
        pagination={pagination}
        onPaginationChange={onPaginationChange}
        sorting={sorting}
        onSortingChange={onSortingChange}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={onColumnVisibilityChange}
        rowSelection={canDeleteEmployees ? rowSelection : undefined}
        onRowSelectionChange={canDeleteEmployees ? onRowSelectionChange : undefined}
        enableRowSelection={canDeleteEmployees}
        getRowId={(row) => row.id}
        showColumnVisibility={showColumnVisibility}
        getColumnLabel={getColumnLabel}
        pageSizeOptions={pageSizeOptions}
        isLoading={isLoading}
        isFetching={isFetching}
        isPlaceholderData={isPlaceholderData}
        skeletonRowCount={pagination.pageSize}
        cellWidths={
          canDeleteEmployees
            ? ["w-10", "w-20", "w-44", "w-32", "w-36", "w-20", "w-28"]
            : ["w-20", "w-44", "w-32", "w-36", "w-20", "w-28"]
        }
        isError={isError}
        errorTitle={t("error.title")}
        errorDescription={t("error.fetchDescription")}
        errorMessage={error?.message}
        retryLabel={tCommon("retry")}
        onRetry={handleRetry}
        emptyIcon={hasActiveFilters ? SearchX : Users}
        emptyTitle={hasActiveFilters ? t("empty.filteredTitle") : t("empty.defaultTitle")}
        emptyDescription={
          hasActiveFilters ? t("empty.filteredDescription") : t("empty.defaultDescription")
        }
        renderMobileCard={renderMobileCard}
      />
    </TableErrorBoundary>
  )
}

export const EmployeeTable = React.memo(BaseEmployeeTable)
