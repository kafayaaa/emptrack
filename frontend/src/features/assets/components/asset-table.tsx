"use client"

import * as React from "react"
import { Box, SearchX } from "lucide-react"
import { DataTable, TableErrorBoundary } from "@/components/shared/data-table"
import { useAssets, type UseAssetsOptions } from "../hooks"
import {
  useDataTablePagination,
  useDataTableSorting,
  type UseDataTablePaginationOptions,
  type UseDataTableSortingOptions,
} from "@/hooks"
import type { ColumnVisibilityState, OnChangeFn, RowSelectionState } from "@tanstack/react-table"
import { ASSET_SORT_FIELDS, type AssetSortField } from "../schema/asset.schema"
import { getAssetColumns, getAssetColumnLabel } from "./columns"
import { AssetMobileCard } from "./asset-mobile-card"
import type { Asset, AssetListInputQuery } from "../types"
import { PERMISSIONS, useAuth } from "@/features/auth"

export interface AssetTableProps {
  /**
   * Additional filter/sorting parameters (e.g. search, category, status).
   */
  filters?: Omit<AssetListInputQuery, "page" | "pageSize">
  /**
   * Pagination options (e.g. defaultPageSize, syncToUrl).
   */
  paginationOptions?: UseDataTablePaginationOptions
  /**
   * Sorting options (e.g. validFields, syncToUrl).
   */
  sortingOptions?: UseDataTableSortingOptions<AssetSortField>
  /**
   * TanStack Query options passed to useAssets hook.
   */
  queryOptions?: UseAssetsOptions
  /**
   * Page size options shown in the pagination dropdown.
   */
  pageSizeOptions?: number[]
  /**
   * Column visibility state for controlled visibility.
   */
  columnVisibility?: ColumnVisibilityState
  /**
   * Callback fired when column visibility changes.
   */
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  /**
   * Row selection state for controlled selection.
   */
  rowSelection?: RowSelectionState
  /**
   * Callback fired when row selection changes.
   */
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  /**
   * Whether to display the Column Visibility DropdownMenu above the table. Default: true.
   */
  showColumnVisibility?: boolean
}

/**
 * Connected Asset Table (EMPTRACK-87) reusing the generic DataTable component from shared/.
 * Provides server-side pagination, sorting, row selection, column visibility,
 * responsive mobile cards, error boundary, and skeleton loading states.
 */
function BaseAssetTable({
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
}: AssetTableProps) {
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const canDeleteAssets = hasPermission(PERMISSIONS.assetsDelete)

  const columns = React.useMemo(
    () =>
      getAssetColumns({
        canSelect: canDeleteAssets,
        showCost: !isEmployeeSelfScoped,
        canLinkEmployee: (employeeId) => !isEmployeeSelfScoped || user.employeeId === employeeId,
      }),
    [canDeleteAssets, isEmployeeSelfScoped, user.employeeId],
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
  } = useDataTableSorting<AssetSortField>({
    validFields: ASSET_SORT_FIELDS,
    ...sortingOptions,
  })

  const requestParams: AssetListInputQuery = React.useMemo(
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

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useAssets(
    requestParams,
    queryOptions,
  )

  const assets = React.useMemo(() => data?.data ?? [], [data?.data])
  const totalRows = data?.meta.total
  const totalPages = data?.meta.totalPages

  const handleRetry = React.useCallback(() => {
    void refetch()
  }, [refetch])

  const hasActiveFilters = Boolean(
    filters && Object.values(filters).some((v) => Boolean(v && String(v).trim() !== "")),
  )

  const cellWidths = React.useMemo(() => {
    const widths = ["w-24", "w-44", "w-28", "w-36", "w-24", "w-32"]
    if (canDeleteAssets) widths.unshift("w-10")
    if (!isEmployeeSelfScoped) widths.push("w-28")
    widths.push("w-28")
    return widths
  }, [canDeleteAssets, isEmployeeSelfScoped])

  return (
    <TableErrorBoundary
      title="Gagal memuat data aset"
      description="Terjadi kendala saat merender tabel data aset."
      onReset={handleRetry}
    >
      <DataTable
        ariaLabel="Tabel Data Aset Inventaris"
        columns={columns}
        data={assets}
        rowCount={totalRows}
        pageCount={totalPages}
        pagination={pagination}
        onPaginationChange={onPaginationChange}
        sorting={sorting}
        onSortingChange={onSortingChange}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={onColumnVisibilityChange}
        rowSelection={canDeleteAssets ? rowSelection : undefined}
        onRowSelectionChange={canDeleteAssets ? onRowSelectionChange : undefined}
        enableRowSelection={canDeleteAssets}
        getRowId={(row) => row.id}
        showColumnVisibility={showColumnVisibility}
        getColumnLabel={getAssetColumnLabel}
        pageSizeOptions={pageSizeOptions}
        isLoading={isLoading}
        isFetching={isFetching}
        isPlaceholderData={isPlaceholderData}
        skeletonRowCount={pagination.pageSize}
        cellWidths={cellWidths}
        isError={isError}
        errorTitle="Gagal memuat data aset"
        errorDescription="Terjadi kendala saat mengambil data aset dari server."
        errorMessage={error?.message}
        retryLabel="Coba Lagi"
        onRetry={handleRetry}
        emptyIcon={hasActiveFilters ? SearchX : Box}
        emptyTitle={
          hasActiveFilters
            ? "Tidak ada aset yang cocok"
            : isEmployeeSelfScoped
              ? "Belum ada aset yang ditugaskan"
              : "Belum ada data aset"
        }
        emptyDescription={
          hasActiveFilters
            ? "Belum ada data aset inventaris yang cocok dengan kriteria pencarian atau filter yang dipilih. Silakan sesuaikan kata kunci atau atur ulang filter Anda."
            : isEmployeeSelfScoped
              ? "Saat ini belum ada perangkat inventaris perusahaan yang ditugaskan kepada Anda."
              : "Sistem belum memiliki catatan aset inventaris. Silakan daftarkan aset pertama untuk memulai pelacakan perangkat keras."
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        renderMobileCard={(asset: Asset, _index: number, row?: any) => (
          <AssetMobileCard
            key={asset.id}
            asset={asset}
            isSelected={canDeleteAssets ? row?.getIsSelected?.() : false}
            onSelectChange={canDeleteAssets ? (val) => row?.toggleSelected?.(val) : undefined}
            canLinkEmployee={
              !isEmployeeSelfScoped ||
              (Boolean(asset.assignedToId) && user.employeeId === asset.assignedToId)
            }
          />
        )}
      />
    </TableErrorBoundary>
  )
}

export const AssetTable = React.memo(BaseAssetTable)
