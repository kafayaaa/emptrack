import React from "react"
import { describe, expect, it, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import * as nuqsModule from "nuqs"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { AssetViewContainer } from "./asset-view-container"

vi.mock("nuqs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("nuqs")>()
  return {
    ...actual,
    useQueryState: vi.fn(),
  }
})

let capturedTableFilters: unknown = null

vi.mock("./asset-table", () => ({
  AssetTable: (props: { filters?: unknown }) => {
    capturedTableFilters = props.filters
    return <div data-testid="asset-table">Asset Table Mock</div>
  },
}))

vi.mock("./asset-bulk-delete-dialog", () => ({
  AssetBulkDeleteDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="asset-bulk-delete-dialog-mock">
      {trigger || <button>Hapus Terpilih</button>}
    </div>
  ),
}))

describe("AssetViewContainer component (EMPTRACK-89)", () => {
  const adminUser = createTestUser(ROLE_NAMES.SuperAdmin)
  const renderView = (props?: React.ComponentProps<typeof AssetViewContainer>) =>
    renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <AssetViewContainer {...props} />
      </AuthProvider>,
    )

  beforeEach(() => {
    vi.clearAllMocks()
    capturedTableFilters = null
  })

  it("merender tanpa error dalam kondisi default tanpa filter aktif", () => {
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })

    const html = renderView()
    expect(html).toContain('data-testid="asset-view-container"')
    expect(html).toContain('data-testid="asset-table"')
    expect(capturedTableFilters).toBeUndefined()
  })

  it("meneruskan filter search, category, status ke AssetTable", () => {
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "search") {
        return ["ThinkPad", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "category") {
        return ["Laptop", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "status") {
        return ["available", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })

    renderView()
    expect(capturedTableFilters).toEqual({
      search: "ThinkPad",
      category: "Laptop",
      status: "available",
    })
  })

  it("memetakan filter penugasan (assignedTo) ke isAssigned secara independen dari status", () => {
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "assignedTo") {
        return ["assigned", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })

    renderView()
    expect(capturedTableFilters).toEqual({
      isAssigned: "true",
    })

    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "assignedTo") {
        return ["unassigned", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "status") {
        return ["maintenance", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })

    renderView()
    expect(capturedTableFilters).toEqual({
      status: "maintenance",
      isAssigned: "false",
    })
  })

  it("menampilkan banner filter dan meneruskan assignedToId ke AssetTable (EMPTRACK-90)", () => {
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "assignedToId") {
        return ["emp-14", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })

    const html = renderView()
    expect(html).toContain('data-testid="assigned-to-filter-banner"')
    expect(html).toContain("emp-14")
    expect(html).toContain('data-testid="clear-assigned-to-filter-button"')
    expect(capturedTableFilters).toEqual({
      assignedToId: "emp-14",
    })
  })

  it("menampilkan floating bulk actions bar saat ada aset yang dipilih (EMPTRACK-93)", () => {
    vi.mocked(nuqsModule.useQueryState).mockReturnValue(["", vi.fn()] as unknown as ReturnType<
      typeof nuqsModule.useQueryState
    >)

    const html = renderView({ initialRowSelection: { "ast-1": true, "ast-2": true } })

    expect(html).toContain('data-testid="asset-bulk-actions-bar"')
    expect(html).toContain("2")
    expect(html).toContain("aset dipilih")
    expect(html).toContain("Batal")
    expect(html).toContain('data-testid="asset-bulk-delete-dialog-mock"')
  })
})
