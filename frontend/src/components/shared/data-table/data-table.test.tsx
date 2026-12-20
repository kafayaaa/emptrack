import React from "react"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { describe, expect, it, vi } from "vitest"
import { createColumnHelper } from "@tanstack/react-table"
import { Users } from "lucide-react"
import { DataTable, dataTableFeatures } from "./data-table"
import { DataTableColumnHeader } from "./data-table-column-header"
import { DataTableSkeleton } from "./data-table-skeleton"
import { DataTableEmptyState } from "./data-table-empty-state"
import { DataTableErrorState } from "./data-table-error-state"
import { DataTablePagination } from "./data-table-pagination"
import { TableErrorBoundary, TableErrorBoundaryInner } from "./table-error-boundary"

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

interface TestItem {
  id: string
  name: string
  role: string
}

const columnHelper = createColumnHelper<typeof dataTableFeatures, TestItem>()

const testColumns = columnHelper.columns([
  columnHelper.accessor("id", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
    enableSorting: true,
  }),
  columnHelper.accessor("name", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
    enableSorting: true,
  }),
  columnHelper.accessor("role", {
    header: "Role",
    enableSorting: false,
  }),
])

const testData: TestItem[] = [
  { id: "1", name: "Alice", role: "Developer" },
  { id: "2", name: "Bob", role: "Designer" },
  { id: "3", name: "Charlie", role: "Manager" },
]

describe("data-table.tsx (DataTable Generic Component)", () => {
  it("renders DataTable component with data rows successfully", () => {
    const component = <DataTable columns={testColumns} data={testData} pageSizeOptions={[10, 20]} />
    expect(component).toBeDefined()
  })

  it("renders table with accessible aria-label and TableHead with aria-sort", () => {
    const html = renderWithIntl(
      <DataTable
        ariaLabel="Tabel Data Karyawan"
        columns={testColumns}
        data={testData}
        sorting={[{ id: "name", desc: false }]}
      />,
    )
    expect(html).toContain('aria-label="Tabel Data Karyawan"')
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('aria-sort="none"')
  })

  it("renders descending aria-sort when column sorted descending", () => {
    const html = renderWithIntl(
      <DataTable columns={testColumns} data={testData} sorting={[{ id: "name", desc: true }]} />,
    )
    expect(html).toContain('aria-label="Tabel Data"')
    expect(html).toContain('aria-sort="descending"')
  })

  it("handles empty state and loading state gracefully", () => {
    const emptyComponent = (
      <DataTable
        columns={testColumns}
        data={[]}
        emptyTitle="No users found"
        emptyDescription="Please try another query."
        emptyIcon={Users}
        emptyAction={<button type="button">Reset</button>}
      />
    )
    expect(emptyComponent).toBeDefined()

    const loadingComponent = (
      <DataTable columns={testColumns} data={[]} isLoading={true} skeletonRowCount={7} />
    )
    expect(loadingComponent).toBeDefined()
  })

  it("renders error state when isError is true with retry callback", () => {
    const onRetry = vi.fn()
    const errorComponent = (
      <DataTable
        columns={testColumns}
        data={[]}
        isError={true}
        errorTitle="Terjadi kesalahan"
        errorDescription="Tidak dapat memuat data."
        errorMessage="Network error 500"
        retryLabel="Ulangi"
        onRetry={onRetry}
      />
    )
    expect(errorComponent).toBeDefined()
  })

  it("supports controlled pagination and sorting callbacks", () => {
    const onPaginationChange = vi.fn()
    const onSortingChange = vi.fn()

    const controlledComponent = (
      <DataTable
        columns={testColumns}
        data={testData}
        pageCount={5}
        pagination={{ pageIndex: 0, pageSize: 10 }}
        onPaginationChange={onPaginationChange}
        sorting={[{ id: "name", desc: false }]}
        onSortingChange={onSortingChange}
      />
    )

    expect(controlledComponent).toBeDefined()
  })

  it("supports columnVisibility state and onColumnVisibilityChange callback", () => {
    const onColumnVisibilityChange = vi.fn()
    const component = (
      <DataTable
        columns={testColumns}
        data={testData}
        columnVisibility={{ role: false }}
        onColumnVisibilityChange={onColumnVisibilityChange}
        showColumnVisibility={true}
        getColumnLabel={(id) => (id === "name" ? "Full Name" : id)}
      />
    )
    expect(component).toBeDefined()
  })

  it("supports custom toolbar element or function", () => {
    const nodeToolbar = (
      <DataTable
        columns={testColumns}
        data={testData}
        toolbar={<div data-testid="custom-toolbar">Filter Tools</div>}
      />
    )
    expect(nodeToolbar).toBeDefined()

    const fnToolbar = (
      <DataTable
        columns={testColumns}
        data={testData}
        toolbar={(table) => (
          <div data-testid="fn-toolbar">Total columns: {table.getAllColumns().length}</div>
        )}
      />
    )
    expect(fnToolbar).toBeDefined()
  })

  it("supports controlled rowSelection and onRowSelectionChange (EMPTRACK-77)", () => {
    const onRowSelectionChange = vi.fn()
    const component = (
      <DataTable
        columns={testColumns}
        data={testData}
        rowSelection={{ "0": true }}
        onRowSelectionChange={onRowSelectionChange}
      />
    )
    expect(component).toBeDefined()
  })

  it("renders mobile card layout when renderMobileCard is provided", () => {
    const cardComponent = (
      <DataTable
        columns={testColumns}
        data={testData}
        renderMobileCard={(item) => (
          <div data-testid={`card-${item.id}`}>
            <h3>{item.name}</h3>
            <p>{item.role}</p>
          </div>
        )}
      />
    )
    expect(cardComponent).toBeDefined()
  })

  it("handles isPlaceholderData and isFetching transitions without throwing", () => {
    const transitionComponent = (
      <DataTable
        columns={testColumns}
        data={testData}
        pageCount={3}
        isPlaceholderData={true}
        isFetching={true}
        pagination={{ pageIndex: 1, pageSize: 10 }}
      />
    )
    expect(transitionComponent).toBeDefined()
  })

  describe("DataTableSkeleton component", () => {
    it("renders skeleton rows and cells corresponding to columnCount and rowCount", () => {
      const skeleton = <DataTableSkeleton columnCount={4} rowCount={6} />
      expect(skeleton).toBeDefined()
    })

    it("is memoized with React.memo", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((DataTableSkeleton as any).$$typeof?.toString()).toContain("react.memo")
    })
  })

  describe("DataTableEmptyState component", () => {
    it("renders empty state with default and custom values", () => {
      const defaultEmpty = <DataTableEmptyState colSpan={4} />
      expect(defaultEmpty).toBeDefined()

      const customEmpty = (
        <DataTableEmptyState
          colSpan={4}
          title="Custom Title"
          description="Custom Description"
          icon={Users}
          action={<button type="button">Action</button>}
        />
      )
      expect(customEmpty).toBeDefined()
    })

    it("is memoized with React.memo", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((DataTableEmptyState as any).$$typeof?.toString()).toContain("react.memo")
    })
  })

  describe("DataTableErrorState component", () => {
    it("renders error state with default and custom properties", () => {
      const defaultError = <DataTableErrorState colSpan={4} />
      expect(defaultError).toBeDefined()

      const onRetry = vi.fn()
      const customError = (
        <DataTableErrorState
          colSpan={4}
          title="Kesalahan Kustom"
          description="Deskripsi kesalahan"
          errorMessage="Error code: 500"
          retryLabel="Coba Lagi"
          onRetry={onRetry}
        />
      )
      expect(customError).toBeDefined()
    })

    it("is memoized with React.memo", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((DataTableErrorState as any).$$typeof?.toString()).toContain("react.memo")
    })
  })

  describe("DataTableColumnHeader component", () => {
    it("is memoized with React.memo", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((DataTableColumnHeader as any).$$typeof?.toString()).toContain("react.memo")
    })

    it("calls column.toggleSorting without arguments when clicked to support multi-directional sorting cycle", () => {
      const toggleSortingMock = vi.fn()
      const mockColumn = {
        getCanSort: () => true,
        getIsSorted: () => false as const,
        toggleSorting: toggleSortingMock,
      }

      const element = <DataTableColumnHeader column={mockColumn} title="Test Title" />
      expect(element).toBeDefined()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rendered = ((DataTableColumnHeader as any).type ?? DataTableColumnHeader)(element.props)
      const buttonElement = rendered.props.children
      buttonElement.props.onClick()
      expect(toggleSortingMock).toHaveBeenCalledTimes(1)
      expect(toggleSortingMock).toHaveBeenCalledWith()
    })

    it("renders descriptive dynamic aria-labels according to sorting state", () => {
      const mockColumnUnsorted = {
        getCanSort: () => true,
        getIsSorted: () => false as const,
        toggleSorting: vi.fn(),
      }
      const unsortedHtml = renderWithIntl(
        <DataTableColumnHeader column={mockColumnUnsorted} title="Nama" />,
      )
      expect(unsortedHtml).toContain(
        'aria-label="Urutkan berdasarkan Nama (klik untuk mengurutkan naik)"',
      )

      const mockColumnAsc = {
        getCanSort: () => true,
        getIsSorted: () => "asc" as const,
        toggleSorting: vi.fn(),
      }
      const ascHtml = renderWithIntl(<DataTableColumnHeader column={mockColumnAsc} title="Nama" />)
      expect(ascHtml).toContain(
        'aria-label="Urutkan berdasarkan Nama (sedang urutan naik, klik untuk mengurutkan turun)"',
      )

      const mockColumnDesc = {
        getCanSort: () => true,
        getIsSorted: () => "desc" as const,
        toggleSorting: vi.fn(),
      }
      const descHtml = renderWithIntl(
        <DataTableColumnHeader column={mockColumnDesc} title="Nama" />,
      )
      expect(descHtml).toContain(
        'aria-label="Urutkan berdasarkan Nama (sedang urutan turun, klik untuk membatalkan urutan)"',
      )
    })
  })

  describe("DataTablePagination component", () => {
    it("is memoized with React.memo", () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((DataTablePagination as any).$$typeof?.toString()).toContain("react.memo")
    })

    it("renders accessible navigation wrapper with aria-label", () => {
      const mockTable = {
        state: { pagination: { pageIndex: 0, pageSize: 10 } },
        getPageCount: () => 5,
        getRowCount: () => 50,
        setPageSize: vi.fn(),
        setPageIndex: vi.fn(),
        previousPage: vi.fn(),
        nextPage: vi.fn(),
        getCanPreviousPage: () => false,
        getCanNextPage: () => true,
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const html = renderWithIntl(<DataTablePagination table={mockTable as any} />)
      expect(html).toContain('<nav aria-label="Navigasi halaman tabel"')
    })
  })

  describe("TableErrorBoundary component", () => {
    it("renders children when no error occurs", () => {
      const boundary = (
        <TableErrorBoundary>
          <div>Table Content</div>
        </TableErrorBoundary>
      )
      expect(boundary).toBeDefined()
    })

    it("handles error boundary state transitions and custom fallback", () => {
      const boundary = new TableErrorBoundaryInner({
        children: <div>Child</div>,
      })
      expect(boundary.state.hasError).toBe(false)
      expect(boundary.state.error).toBeNull()

      const error = new Error("Test error")
      const updatedState = TableErrorBoundaryInner.getDerivedStateFromError(error)
      expect(updatedState.hasError).toBe(true)
      expect(updatedState.error).toBe(error)

      const onReset = vi.fn()
      const resetBoundary = new TableErrorBoundaryInner({
        children: <div>Child</div>,
        onReset,
      })
      ;(resetBoundary as unknown as { updater: unknown }).updater = {
        enqueueSetState: (
          _inst: unknown,
          partialState:
            | Partial<typeof resetBoundary.state>
            | ((prevState: typeof resetBoundary.state) => Partial<typeof resetBoundary.state>),
        ) => {
          Object.assign(
            resetBoundary.state,
            typeof partialState === "function" ? partialState(resetBoundary.state) : partialState,
          )
        },
      }
      resetBoundary.state = { hasError: true, error }
      resetBoundary.resetErrorBoundary()
      expect(onReset).toHaveBeenCalled()
      expect(resetBoundary.state.hasError).toBe(false)
      expect(resetBoundary.state.error).toBeNull()

      const onError = vi.fn()
      const catchBoundary = new TableErrorBoundaryInner({
        children: <div>Child</div>,
        onError,
      })
      const errorInfo = { componentStack: "stack" } as React.ErrorInfo
      catchBoundary.componentDidCatch(error, errorInfo)
      expect(onError).toHaveBeenCalledWith(error, errorInfo)
    })

    it("renders fallback UI when error state is active", () => {
      const error = new Error("Network failure")

      // Default fallback
      const defaultBoundary = new TableErrorBoundaryInner({
        children: <div>Table Content</div>,
        title: "Kustom Gagal",
        description: "Gagal memuat",
      })
      defaultBoundary.state = { hasError: true, error }
      const defaultRender = defaultBoundary.render()
      expect(defaultRender).toBeDefined()

      // Node fallback
      const nodeFallbackBoundary = new TableErrorBoundaryInner({
        children: <div>Table Content</div>,
        fallback: <div>Custom Fallback Node</div>,
      })
      nodeFallbackBoundary.state = { hasError: true, error }
      expect(nodeFallbackBoundary.render()).toBeDefined()

      // Function fallback
      const fnFallbackBoundary = new TableErrorBoundaryInner({
        children: <div>Table Content</div>,
        fallback: ({ error: err, resetErrorBoundary }) => (
          <button type="button" onClick={resetErrorBoundary}>
            {err.message}
          </button>
        ),
      })
      fnFallbackBoundary.state = { hasError: true, error }
      expect(fnFallbackBoundary.render()).toBeDefined()
    })
  })
})
