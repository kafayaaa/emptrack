"use client"

import * as React from "react"
import {
  flexRender,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { DataTablePagination } from "./data-table-pagination"
import { DataTableSkeleton } from "./data-table-skeleton"
import { DataTableEmptyContent, DataTableEmptyState } from "./data-table-empty-state"
import { DataTableErrorContent, DataTableErrorState } from "./data-table-error-state"
import { DataTableColumnVisibility } from "./data-table-column-visibility"
import { dataTableFeatures } from "./data-table"

export interface VirtualizedDataTableProps<TData extends RowData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<any, TData, any>[]
  data: TData[]

  /**
   * Approximate height in pixels for each table row. Default: 48px.
   */
  estimateRowHeight?: number

  /**
   * Approximate height in pixels for each mobile card item (including vertical spacing). Default: 160px.
   */
  estimateMobileCardHeight?: number

  /**
   * Number of items to render above and below the visible viewport window. Default: 10.
   */
  overscan?: number

  /**
   * Height of the virtual scrollable container (e.g. 500, "600px", "calc(100vh - 280px)"). Default: 500px.
   */
  height?: number | string

  /**
   * Optional CSS class for the scroll container.
   */
  containerClassName?: string

  // Server-side / controlled pagination & sorting options
  pageCount?: number
  rowCount?: number
  pagination?: PaginationState
  onPaginationChange?: OnChangeFn<PaginationState>
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  columnVisibility?: ColumnVisibilityState
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>
  rowSelection?: RowSelectionState
  onRowSelectionChange?: OnChangeFn<RowSelectionState>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  enableRowSelection?: boolean | ((row: any) => boolean)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getRowId?: (originalRow: TData, index: number, parent?: any) => string
  /**
   * Whether to display the column visibility toggle dropdown button above the table.
   */
  showColumnVisibility?: boolean
  /**
   * Optional custom column label mapping for the visibility dropdown.
   */
  getColumnLabel?: (columnId: string) => string
  /**
   * Optional custom toolbar element or function receiving the table instance.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toolbar?: React.ReactNode | ((table: any) => React.ReactNode)
  showPagination?: boolean

  isLoading?: boolean
  isFetching?: boolean
  isPlaceholderData?: boolean
  skeletonRowCount?: number
  cellWidths?: string[]
  isError?: boolean
  errorTitle?: string
  errorDescription?: string
  errorMessage?: string
  retryLabel?: string
  onRetry?: () => void
  emptyMessage?: string
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: LucideIcon
  emptyAction?: React.ReactNode
  pageSizeOptions?: number[]
  /**
   * Accessible table label for screen readers. Defaults to "Tabel Data".
   */
  ariaLabel?: string

  /**
   * Infinite scroll callback invoked when user scrolls near the bottom of the virtual list.
   */
  onScrollToBottom?: () => void

  /**
   * Status indicating more pages are currently being fetched in infinite scroll mode.
   */
  isFetchingNextPage?: boolean

  /**
   * Distance in items from the bottom of the list to trigger onScrollToBottom. Default: 5.
   */
  scrollThreshold?: number

  /**
   * Optional custom card renderer for responsive mobile layout (< md screen).
   * If provided, cards will be rendered instead of the table on mobile viewports.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderMobileCard?: (item: TData, index: number, row?: any) => React.ReactNode
}

/**
 * VirtualizedDataTable provides high-performance rendering for large datasets
 * by only mounting table rows within and immediately around the scroll viewport.
 */
export function VirtualizedDataTable<TData extends RowData>({
  columns,
  data,
  estimateRowHeight = 48,
  estimateMobileCardHeight = 160,
  overscan = 10,
  height = 500,
  containerClassName,
  pageCount,
  rowCount,
  pagination: controlledPagination,
  onPaginationChange,
  sorting: controlledSorting,
  onSortingChange,
  columnVisibility: controlledColumnVisibility,
  onColumnVisibilityChange,
  rowSelection: controlledRowSelection,
  onRowSelectionChange,
  enableRowSelection,
  getRowId,
  showColumnVisibility = false,
  getColumnLabel,
  toolbar,
  showPagination = false,
  isLoading = false,
  isFetching = false,
  isPlaceholderData = false,
  skeletonRowCount,
  cellWidths,
  isError = false,
  errorTitle,
  errorDescription,
  errorMessage,
  retryLabel,
  onRetry,
  emptyMessage,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  emptyAction,
  pageSizeOptions,
  ariaLabel,
  onScrollToBottom,
  isFetchingNextPage = false,
  scrollThreshold = 5,
  renderMobileCard,
}: VirtualizedDataTableProps<TData>) {
  const tCommon = useTranslations("common")
  // State lokal jika tabel beroperasi un-controlled / client-side
  const [internalSorting, setInternalSorting] = React.useState<SortingState>([])
  const [internalPagination, setInternalPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [internalColumnVisibility, setInternalColumnVisibility] =
    React.useState<ColumnVisibilityState>({})
  const [internalRowSelection, setInternalRowSelection] = React.useState<RowSelectionState>({})

  const isManualPagination = typeof pageCount !== "undefined" || typeof rowCount !== "undefined"
  const isManualSorting =
    typeof controlledSorting !== "undefined" && typeof onSortingChange === "function"

  const sorting = controlledSorting ?? internalSorting
  const setSorting = onSortingChange ?? setInternalSorting

  const pagination = controlledPagination ?? internalPagination
  const setPagination = onPaginationChange ?? setInternalPagination

  const columnVisibility = controlledColumnVisibility ?? internalColumnVisibility
  const setColumnVisibility = onColumnVisibilityChange ?? setInternalColumnVisibility

  const rowSelection = controlledRowSelection ?? internalRowSelection
  const setRowSelection = onRowSelectionChange ?? setInternalRowSelection

  const table = useTable(
    {
      features: dataTableFeatures,
      data,
      columns: columns as never,
      getRowId,
      pageCount,
      rowCount,
      state: {
        sorting,
        pagination,
        columnVisibility,
        rowSelection,
      },
      onSortingChange: setSorting,
      onPaginationChange: setPagination,
      onColumnVisibilityChange: setColumnVisibility,
      onRowSelectionChange: setRowSelection,
      enableRowSelection,
      manualPagination: isManualPagination,
      manualSorting: isManualSorting,
    },
    (state) => state,
  )

  // Client-side paginated mode uses the paginated row model; infinite/unpaginated modes render all sorted rows.
  const rows =
    showPagination && !isManualPagination
      ? table.getRowModel().rows
      : table.getSortedRowModel().rows

  // Ref container untuk scrolling viewport virtualization
  const scrollContainerRef = React.useRef<HTMLDivElement>(null)

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual returns methods managed outside React Compiler memoization
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => estimateRowHeight,
    overscan,
  })

  const virtualRows = rowVirtualizer.getVirtualItems()
  const totalVirtualSize = rowVirtualizer.getTotalSize()

  // Infinite scroll trigger: when the last visible virtual item is within scrollThreshold items from the end
  React.useEffect(() => {
    if (!onScrollToBottom || isFetchingNextPage || rows.length === 0) return

    const lastItem = virtualRows[virtualRows.length - 1]
    if (!lastItem) return

    if (lastItem.index >= rows.length - 1 - scrollThreshold) {
      onScrollToBottom()
    }
  }, [virtualRows, rows.length, onScrollToBottom, isFetchingNextPage, scrollThreshold])

  const paddingTop = virtualRows.length > 0 ? (virtualRows[0]?.start ?? 0) : 0
  const paddingBottom =
    virtualRows.length > 0 ? totalVirtualSize - (virtualRows[virtualRows.length - 1]?.end ?? 0) : 0

  const showTransitionFeedback = isPlaceholderData || (isFetching && !isLoading)
  const containerHeightStyle = typeof height === "number" ? `${height}px` : height

  // Mobile container ref and scroll handler for infinite scrolling
  const mobileContainerRef = React.useRef<HTMLDivElement>(null)
  const mobileSentinelRef = React.useRef<HTMLDivElement>(null)

  const mobileOverscan = Math.min(overscan, 6)
  const mobileVirtualizer = useVirtualizer({
    count: renderMobileCard ? rows.length : 0,
    getScrollElement: () => mobileContainerRef.current,
    estimateSize: () => estimateMobileCardHeight,
    overscan: mobileOverscan,
    enabled: Boolean(renderMobileCard),
  })

  const mobileVirtualRows = mobileVirtualizer.getVirtualItems()
  const totalMobileSize = mobileVirtualizer.getTotalSize()

  React.useEffect(() => {
    if (!renderMobileCard || !onScrollToBottom || isFetchingNextPage || rows.length === 0) return

    const lastItem = mobileVirtualRows[mobileVirtualRows.length - 1]
    if (!lastItem) return

    if (lastItem.index >= rows.length - 1 - scrollThreshold) {
      onScrollToBottom()
    }
  }, [
    renderMobileCard,
    mobileVirtualRows,
    rows.length,
    onScrollToBottom,
    isFetchingNextPage,
    scrollThreshold,
  ])

  const handleMobileScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!onScrollToBottom || isFetchingNextPage || rows.length === 0) return
      const target = e.currentTarget
      const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight
      // Trigger fetch when user is within 250px of the bottom
      if (distanceToBottom <= 250) {
        onScrollToBottom()
      }
    },
    [onScrollToBottom, isFetchingNextPage, rows.length],
  )

  // IntersectionObserver as fallback/supplement for mobile scroll trigger
  React.useEffect(() => {
    if (!onScrollToBottom || !mobileSentinelRef.current || isFetchingNextPage) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onScrollToBottom()
        }
      },
      {
        root: mobileContainerRef.current,
        rootMargin: "150px",
        threshold: 0.1,
      },
    )

    observer.observe(mobileSentinelRef.current)
    return () => observer.disconnect()
  }, [onScrollToBottom, isFetchingNextPage, rows.length])

  const visibleColumnCount = table.getVisibleLeafColumns().length || columns.length

  return (
    <div className="flex flex-col gap-3">
      {(showColumnVisibility || toolbar) && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {typeof toolbar === "function" ? toolbar(table) : toolbar}
          </div>
          {showColumnVisibility && (
            <DataTableColumnVisibility table={table} getColumnLabel={getColumnLabel} />
          )}
        </div>
      )}

      <div className="relative overflow-hidden rounded-lg border border-border bg-card shadow-xs">
        {showTransitionFeedback && (
          <div
            data-testid="data-table-translucent-indicator"
            className="absolute inset-x-0 top-0 z-20 h-0.5 animate-pulse bg-primary/70"
          />
        )}

        {/* Mobile Card List View (rendered on < md when renderMobileCard is provided) */}
        {renderMobileCard && (
          <div
            ref={mobileContainerRef}
            onScroll={handleMobileScroll}
            data-slot="virtual-mobile-container"
            style={{ height: containerHeightStyle }}
            className={`block overflow-auto p-3 transition-opacity duration-200 md:hidden ${
              isPlaceholderData ? "pointer-events-none opacity-60" : "opacity-100"
            }`}
          >
            {isError ? (
              <div className="p-2">
                <DataTableErrorContent
                  title={errorTitle}
                  description={errorDescription}
                  errorMessage={errorMessage}
                  retryLabel={retryLabel}
                  onRetry={onRetry}
                />
              </div>
            ) : isLoading ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: skeletonRowCount ?? 6 }).map((_, idx) => (
                  <div
                    key={`virtual-mobile-skeleton-${idx}`}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="h-5 w-32 animate-pulse rounded bg-muted" />
                      <div className="h-5 w-16 animate-pulse rounded bg-muted" />
                    </div>
                    <div className="h-4 w-48 animate-pulse rounded bg-muted" />
                    <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : rows.length === 0 ? (
              <div className="p-2">
                <DataTableEmptyContent
                  icon={emptyIcon}
                  title={emptyTitle ?? (emptyMessage ? emptyMessage : undefined)}
                  description={emptyDescription}
                  action={emptyAction}
                />
              </div>
            ) : (
              <div className="flex flex-col">
                <div
                  data-slot="virtual-mobile-list"
                  style={{ height: `${totalMobileSize}px`, position: "relative", width: "100%" }}
                >
                  {mobileVirtualRows.map((virtualRow) => {
                    const row = rows[virtualRow.index]
                    if (!row) return null

                    return (
                      <div
                        key={row.id}
                        data-index={virtualRow.index}
                        data-slot="virtual-mobile-item"
                        ref={mobileVirtualizer.measureElement}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          transform: `translateY(${virtualRow.start}px)`,
                        }}
                        className="pb-3"
                      >
                        {renderMobileCard(row.original, virtualRow.index, row)}
                      </div>
                    )
                  })}
                </div>

                {/* Sentinel div to trigger loading before user hits absolute bottom */}
                <div ref={mobileSentinelRef} className="h-1 w-full" aria-hidden="true" />

                {isFetchingNextPage && (
                  <div
                    data-testid="data-table-loading-more-mobile"
                    className="py-3 text-center text-xs text-muted-foreground"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <span className="size-2 animate-ping rounded-full bg-primary" />
                      <span>{tCommon("loadingMore")}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Desktop Virtualized Table (hidden on mobile if renderMobileCard is supplied) */}
        <div
          ref={scrollContainerRef}
          data-slot="virtual-scroll-container"
          style={{ height: containerHeightStyle }}
          className={`relative overflow-auto transition-opacity duration-200 ${
            renderMobileCard ? "hidden md:block" : "block"
          } ${containerClassName ?? ""} ${
            isPlaceholderData ? "pointer-events-none opacity-60" : "opacity-100"
          }`}
        >
          <table
            data-slot="table"
            aria-label={ariaLabel ?? tCommon("tableAria")}
            className="w-full caption-bottom text-sm text-foreground"
          >
            <TableHeader className="sticky top-0 z-10 bg-card shadow-xs">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort()
                    const isSorted = header.column.getIsSorted()
                    const ariaSort =
                      isSorted === "asc"
                        ? "ascending"
                        : isSorted === "desc"
                          ? "descending"
                          : canSort
                            ? "none"
                            : undefined

                    return (
                      <TableHead key={header.id} className="bg-card" aria-sort={ariaSort}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isError ? (
                <DataTableErrorState
                  colSpan={visibleColumnCount}
                  title={errorTitle}
                  description={errorDescription}
                  errorMessage={errorMessage}
                  retryLabel={retryLabel}
                  onRetry={onRetry}
                />
              ) : isLoading ? (
                <DataTableSkeleton
                  columnCount={visibleColumnCount}
                  rowCount={skeletonRowCount ?? 10}
                  cellWidths={cellWidths}
                />
              ) : rows.length === 0 ? (
                <DataTableEmptyState
                  colSpan={visibleColumnCount}
                  icon={emptyIcon}
                  title={emptyTitle ?? (emptyMessage ? emptyMessage : undefined)}
                  description={emptyDescription}
                  action={emptyAction}
                />
              ) : (
                <>
                  {paddingTop > 0 && (
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableCell
                        colSpan={visibleColumnCount}
                        style={{ height: `${paddingTop}px`, padding: 0 }}
                        className="border-0"
                      />
                    </TableRow>
                  )}
                  {virtualRows.map((virtualRow) => {
                    const row = rows[virtualRow.index]
                    if (!row) return null

                    return (
                      <TableRow
                        key={row.id}
                        data-index={virtualRow.index}
                        data-state={row.getIsSelected?.() && "selected"}
                        ref={rowVirtualizer.measureElement}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    )
                  })}
                  {paddingBottom > 0 && (
                    <TableRow className="border-0 hover:bg-transparent">
                      <TableCell
                        colSpan={visibleColumnCount}
                        style={{ height: `${paddingBottom}px`, padding: 0 }}
                        className="border-0"
                      />
                    </TableRow>
                  )}
                  {isFetchingNextPage && (
                    <TableRow
                      data-testid="data-table-loading-more"
                      className="border-0 hover:bg-transparent"
                    >
                      <TableCell
                        colSpan={visibleColumnCount}
                        className="py-3 text-center text-xs text-muted-foreground"
                      >
                        <div className="flex items-center justify-center gap-2">
                          <span className="size-2 animate-ping rounded-full bg-primary" />
                          <span>{tCommon("loadingMore")}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </>
              )}
            </TableBody>
          </table>
        </div>
      </div>

      {showPagination && (
        <DataTablePagination
          table={table}
          pageSizeOptions={pageSizeOptions}
          isDisabled={isPlaceholderData}
        />
      )}
    </div>
  )
}
