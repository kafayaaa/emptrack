"use client"

import * as React from "react"
import { SearchX, Users } from "lucide-react"
import { useTranslations } from "next-intl"
import { VirtualizedDataTable, TableErrorBoundary } from "@/components/shared/data-table"
import { useFormatters } from "@/i18n"
import { useInfiniteEmployees, type UseInfiniteEmployeesOptions } from "../hooks"
import { useDataTableSorting, type UseDataTableSortingOptions } from "../../../hooks"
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

export interface EmployeeInfiniteTableProps {
  filters?: Omit<EmployeeListInputQuery, "page">
  sortingOptions?: UseDataTableSortingOptions<EmployeeSortField>
  queryOptions?: UseInfiniteEmployeesOptions
  height?: number | string
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  showColumnVisibility?: boolean
}

function BaseEmployeeInfiniteTable({
  filters,
  sortingOptions,
  queryOptions,
  height = 560,
  columnVisibility,
  onColumnVisibilityChange,
  rowSelection,
  onRowSelectionChange,
  showColumnVisibility = true,
}: EmployeeInfiniteTableProps) {
  const t = useTranslations("employees")
  const tCommon = useTranslations("common")
  const { formatNumber } = useFormatters()
  const getColumnLabel = useEmployeeColumnLabel()
  const canDeleteEmployees = usePermission(PERMISSIONS.employeesDelete)
  const columns = React.useMemo(
    () => getEmployeeColumns({ canSelect: canDeleteEmployees }),
    [canDeleteEmployees],
  )

  const {
    sorting,
    onSortingChange,
    queryParams: sortingParams,
  } = useDataTableSorting<EmployeeSortField>({
    validFields: EMPLOYEE_SORT_FIELDS,
    ...sortingOptions,
  })

  const combinedFilters = React.useMemo(
    () => ({
      ...filters,
      sortBy: sortingParams.sortBy,
      sortOrder: sortingParams.sortOrder,
    }),
    [filters, sortingParams.sortBy, sortingParams.sortOrder],
  )

  const {
    data,
    isLoading,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    isError,
    error,
    refetch,
  } = useInfiniteEmployees(combinedFilters, queryOptions)

  const employees = React.useMemo(() => {
    return data?.pages.flatMap((page) => page.data) ?? []
  }, [data?.pages])

  const totalRows = data?.pages[0]?.meta.total

  const handleRetry = React.useCallback(() => {
    void refetch()
  }, [refetch])

  const handleScrollToBottom = React.useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage()
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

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
      description={t("error.infiniteRenderDescription")}
      onReset={handleRetry}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1 px-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>
            {totalRows
              ? t("infinite.showingOf", {
                  shown: formatNumber(employees.length),
                  total: formatNumber(totalRows),
                })
              : t("infinite.showing", { shown: formatNumber(employees.length) })}
          </span>
          {hasNextPage ? (
            <span className="text-[11px] text-muted-foreground/80 italic">
              {t("infinite.scrollHint")}
            </span>
          ) : employees.length > 0 ? (
            <span className="text-[11px] font-medium text-success">{tCommon("allDataLoaded")}</span>
          ) : null}
        </div>

        <VirtualizedDataTable
          ariaLabel={t("infiniteTableAria")}
          columns={columns}
          data={employees}
          height={height}
          estimateRowHeight={48}
          overscan={10}
          rowCount={totalRows}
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
          isLoading={isLoading}
          cellWidths={
            canDeleteEmployees
              ? ["w-10", "w-20", "w-44", "w-32", "w-36", "w-20", "w-28"]
              : ["w-20", "w-44", "w-32", "w-36", "w-20", "w-28"]
          }
          isFetching={isFetching}
          isFetchingNextPage={isFetchingNextPage}
          onScrollToBottom={handleScrollToBottom}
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
      </div>
    </TableErrorBoundary>
  )
}

export const EmployeeInfiniteTable = React.memo(BaseEmployeeInfiniteTable)
