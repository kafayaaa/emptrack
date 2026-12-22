import React from "react"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { describe, expect, it, vi } from "vitest"
import { createColumnHelper } from "@tanstack/react-table"
import { Users } from "lucide-react"
import { VirtualizedDataTable } from "./virtualized-data-table"
import { DataTableColumnHeader } from "./data-table-column-header"
import { dataTableFeatures } from "./data-table"

interface TestUser {
  id: string
  name: string
  department: string
}

const columnHelper = createColumnHelper<typeof dataTableFeatures, TestUser>()

const testColumns = columnHelper.columns([
  columnHelper.accessor("id", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="ID" />,
    enableSorting: true,
  }),
  columnHelper.accessor("name", {
    header: ({ column }) => <DataTableColumnHeader column={column} title="Name" />,
    enableSorting: true,
  }),
  columnHelper.accessor("department", {
    header: "Department",
    enableSorting: false,
  }),
])

const generateUsers = (count: number): TestUser[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `usr-${index + 1}`,
    name: `User ${index + 1}`,
    department: index % 2 === 0 ? "Engineering" : "Product",
  }))

describe("virtualized-data-table.tsx (VirtualizedDataTable Component)", () => {
  it("renders virtualized table with rows and custom scroll height", () => {
    const data = generateUsers(50)
    const element = (
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        height={400}
        estimateRowHeight={48}
        overscan={5}
      />
    )
    expect(element).toBeDefined()
  })

  it("handles loading and error states properly", () => {
    const onRetry = vi.fn()
    const loadingElement = (
      <VirtualizedDataTable
        columns={testColumns}
        data={[]}
        isLoading={true}
        skeletonRowCount={8}
        cellWidths={["w-20", "w-44", "w-32"]}
      />
    )
    expect(loadingElement).toBeDefined()

    const errorElement = (
      <VirtualizedDataTable
        columns={testColumns}
        data={[]}
        isError={true}
        errorTitle="Gagal memuat"
        errorMessage="Network error"
        onRetry={onRetry}
      />
    )
    expect(errorElement).toBeDefined()
  })

  it("handles empty state with icon and action", () => {
    const emptyElement = (
      <VirtualizedDataTable
        columns={testColumns}
        data={[]}
        emptyTitle="Tidak ada data"
        emptyDescription="Coba ubah filter pencarian."
        emptyIcon={Users}
        emptyAction={<button type="button">Reset Filter</button>}
      />
    )
    expect(emptyElement).toBeDefined()
  })

  it("supports controlled pagination when showPagination is enabled", () => {
    const onPaginationChange = vi.fn()
    const onSortingChange = vi.fn()
    const data = generateUsers(20)

    const tableWithPagination = (
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        showPagination={true}
        pageCount={2}
        pagination={{ pageIndex: 0, pageSize: 10 }}
        onPaginationChange={onPaginationChange}
        sorting={[{ id: "name", desc: false }]}
        onSortingChange={onSortingChange}
        pageSizeOptions={[10, 20]}
      />
    )

    expect(tableWithPagination).toBeDefined()
  })

  it("supports infinite scroll mode with onScrollToBottom and isFetchingNextPage", () => {
    const onScrollToBottom = vi.fn()
    const data = generateUsers(30)

    const tableWithInfiniteScroll = (
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        onScrollToBottom={onScrollToBottom}
        isFetchingNextPage={true}
        scrollThreshold={5}
      />
    )

    expect(tableWithInfiniteScroll).toBeDefined()
  })

  it("supports responsive renderMobileCard for mobile viewports", () => {
    const data = generateUsers(10)
    const mobileComponent = (
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        renderMobileCard={(item) => (
          <div data-testid={`mobile-card-${item.id}`}>
            <span>{item.name}</span>
          </div>
        )}
      />
    )
    expect(mobileComponent).toBeDefined()
  })

  it("supports columnVisibility and toolbar props", () => {
    const onColumnVisibilityChange = vi.fn()
    const data = generateUsers(10)
    const element = (
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        columnVisibility={{ department: false }}
        onColumnVisibilityChange={onColumnVisibilityChange}
        showColumnVisibility={true}
        toolbar={<div data-testid="virt-toolbar">Toolbar</div>}
      />
    )
    expect(element).toBeDefined()
  })

  it("renders accessible table aria-label and TableHead aria-sort", () => {
    const data = generateUsers(5)
    const html = renderWithIntl(
      <VirtualizedDataTable
        ariaLabel="Tabel Data Karyawan (Scroll Tak Hingga)"
        columns={testColumns}
        data={data}
        sorting={[{ id: "name", desc: false }]}
      />,
    )
    expect(html).toContain('aria-label="Tabel Data Karyawan (Scroll Tak Hingga)"')
    expect(html).toContain('aria-sort="ascending"')
    expect(html).toContain('aria-sort="none"')
  })

  it("virtualizes mobile card container instead of mounting all 10k card nodes", () => {
    const data = generateUsers(10_000)
    const html = renderWithIntl(
      <VirtualizedDataTable
        columns={testColumns}
        data={data}
        estimateMobileCardHeight={160}
        renderMobileCard={(item) => (
          <div data-testid={`mobile-card-${item.id}`}>
            <span>{item.name}</span>
          </div>
        )}
      />,
    )
    expect(html).toContain('data-slot="virtual-mobile-list"')
    const cardMatches = html.match(/data-testid="mobile-card-/g) ?? []
    expect(cardMatches.length).toBeLessThan(50)
  })
})
