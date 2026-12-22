"use client"

import * as React from "react"
import { Box, SearchX } from "lucide-react"
import { useTranslations } from "next-intl"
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
import { getAssetColumns, useAssetColumnLabel } from "./columns"
import { AssetMobileCard } from "./asset-mobile-card"
import { AssetRowActions } from "./asset-row-actions"
import type { Asset, AssetListInputQuery } from "../types"
import { PERMISSIONS, useAuth } from "@/features/auth"

const ASSET_FILTER_KEYS = ["search", "category", "status", "assignedToId", "isAssigned"] as const

export interface AssetTableProps {
  filters?: Omit<AssetListInputQuery, "page" | "pageSize">
  paginationOptions?: UseDataTablePaginationOptions
  sortingOptions?: UseDataTableSortingOptions<AssetSortField>
  queryOptions?: UseAssetsOptions
  pageSizeOptions?: number[]
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  showColumnVisibility?: boolean
}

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
  const t = useTranslations("assets")
  const tCommon = useTranslations("common")
  const getColumnLabel = useAssetColumnLabel()
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const canDeleteAssets = hasPermission(PERMISSIONS.assetsDelete)
  const canPerformRowAction =
    hasPermission(PERMISSIONS.assetsUpdate) ||
    canDeleteAssets ||
    hasPermission(PERMISSIONS.assetsAssign) ||
    hasPermission(PERMISSIONS.assetsReturn)

  const columns = React.useMemo(
    () =>
      getAssetColumns({
        canSelect: canDeleteAssets,
        showCost: !isEmployeeSelfScoped,
        showActions: canPerformRowAction,
        canLinkEmployee: (employeeId) => !isEmployeeSelfScoped || user.employeeId === employeeId,
      }),
    [canDeleteAssets, canPerformRowAction, isEmployeeSelfScoped, user.employeeId],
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
    filters &&
    ASSET_FILTER_KEYS.some((key) => {
      const value = filters[key]
      return value !== undefined && value !== null && String(value).trim() !== ""
    }),
  )

  const renderMobileCard = React.useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (asset: Asset, _index: number, row?: any) => (
      <AssetMobileCard
        key={asset.id}
        asset={asset}
        isSelected={canDeleteAssets ? row?.getIsSelected?.() : false}
        onSelectChange={canDeleteAssets ? (val) => row?.toggleSelected?.(val) : undefined}
        showCost={!isEmployeeSelfScoped}
        actionsSlot={canPerformRowAction ? <AssetRowActions asset={asset} /> : undefined}
        canLinkEmployee={
          !isEmployeeSelfScoped ||
          (Boolean(asset.assignedToId) && user.employeeId === asset.assignedToId)
        }
      />
    ),
    [canDeleteAssets, canPerformRowAction, isEmployeeSelfScoped, user.employeeId],
  )

  const cellWidths = React.useMemo(() => {
    const widths = ["w-24", "w-44", "w-28", "w-36", "w-24", "w-32"]
    if (canDeleteAssets) widths.unshift("w-10")
    if (!isEmployeeSelfScoped) widths.push("w-28")
    widths.push("w-28")
    if (canPerformRowAction) widths.push("w-12")
    return widths
  }, [canDeleteAssets, canPerformRowAction, isEmployeeSelfScoped])

  return (
    <TableErrorBoundary
      title={t("error.title")}
      description={t("error.renderDescription")}
      onReset={handleRetry}
    >
      <DataTable
        ariaLabel={t("tableAria")}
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
        getColumnLabel={getColumnLabel}
        pageSizeOptions={pageSizeOptions}
        isLoading={isLoading}
        isFetching={isFetching}
        isPlaceholderData={isPlaceholderData}
        skeletonRowCount={pagination.pageSize}
        cellWidths={cellWidths}
        isError={isError}
        errorTitle={t("error.title")}
        errorDescription={t("error.fetchDescription")}
        errorMessage={error?.message}
        retryLabel={tCommon("retry")}
        onRetry={handleRetry}
        emptyIcon={hasActiveFilters ? SearchX : Box}
        emptyTitle={
          hasActiveFilters
            ? t("empty.filteredTitle")
            : isEmployeeSelfScoped
              ? t("empty.selfTitle")
              : t("empty.defaultTitle")
        }
        emptyDescription={
          hasActiveFilters
            ? t("empty.filteredDescription")
            : isEmployeeSelfScoped
              ? t("empty.selfDescription")
              : t("empty.defaultDescription")
        }
        renderMobileCard={renderMobileCard}
      />
    </TableErrorBoundary>
  )
}

export const AssetTable = React.memo(BaseAssetTable)
