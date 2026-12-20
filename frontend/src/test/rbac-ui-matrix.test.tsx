import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import * as nuqsModule from "nuqs"
import { AuthProvider, ROLE_NAMES, type RoleName } from "@/features/auth"
import { DashboardView } from "@/features/dashboard/components/dashboard-view"
import * as dashboardHook from "@/features/dashboard/hooks/use-dashboard-summary"
import type { DashboardSummary } from "@/features/dashboard/types"
import { EmployeeViewContainer } from "@/features/employees/components/employee-view-container"
import { EmployeeDetailView } from "@/features/employees/components/employee-detail-view"
import { getEmployeeColumns } from "@/features/employees/components/columns"
import type { Employee } from "@/features/employees/types"
import { AssetViewContainer } from "@/features/assets/components/asset-view-container"
import { AssetDetailView } from "@/features/assets/components/asset-detail-view"
import { getAssetColumns } from "@/features/assets/components/columns"
import type { Asset } from "@/features/assets/types"
import { createTestUser } from "@/test/auth-test-utils"

vi.mock("nuqs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("nuqs")>()
  return {
    ...actual,
    useQueryState: vi.fn(),
  }
})

vi.mock("@/features/employees/components/employee-create-dialog", () => ({
  EmployeeCreateDialog: () => <button data-testid="btn-create-employee">Tambah Karyawan</button>,
}))
vi.mock("@/features/employees/components/employee-edit-dialog", () => ({
  EmployeeEditDialog: () => <button data-testid="btn-edit-employee">Edit Data</button>,
}))
vi.mock("@/features/employees/components/employee-delete-dialog", () => ({
  EmployeeDeleteDialog: () => <button data-testid="btn-delete-employee">Hapus Data</button>,
}))
vi.mock("@/features/employees/components/employee-bulk-delete-dialog", () => ({
  EmployeeBulkDeleteDialog: () => (
    <button data-testid="btn-bulk-delete-employee">Hapus Karyawan Terpilih</button>
  ),
}))
vi.mock("@/features/employees/components/employee-filters", () => ({
  EmployeeFilters: () => <div data-testid="employee-filters-mock" />,
}))

vi.mock("@/features/employees/components/employee-table", () => ({
  EmployeeTable: ({
    rowSelection,
    onRowSelectionChange,
  }: {
    rowSelection?: unknown
    onRowSelectionChange?: unknown
  }) => (
    <div
      data-testid="employee-table-mock"
      data-selection-enabled={String(
        rowSelection !== undefined && onRowSelectionChange !== undefined,
      )}
    />
  ),
}))

vi.mock("@/features/assets/components/asset-create-dialog", () => ({
  AssetCreateDialog: () => <button data-testid="btn-create-asset">Tambah Aset</button>,
}))
vi.mock("@/features/assets/components/asset-edit-dialog", () => ({
  AssetEditDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="asset-edit-dialog-mock">{trigger || <button>Edit Aset</button>}</div>
  ),
}))
vi.mock("@/features/assets/components/asset-delete-dialog", () => ({
  AssetDeleteDialog: () => <button data-testid="btn-delete-asset">Hapus Aset</button>,
}))
vi.mock("@/features/assets/components/asset-assign-dialog", () => ({
  AssetAssignDialog: () => <button data-testid="asset-assign-button">Tugaskan Aset Ini</button>,
}))
vi.mock("@/features/assets/components/asset-return-dialog", () => ({
  AssetReturnDialog: () => <button data-testid="asset-return-button">Kembalikan Aset</button>,
}))
vi.mock("@/features/approvals/components/approval-request-dialog", () => ({
  ApprovalRequestDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="approval-request-dialog-mock">
      {trigger || <button>Ajukan Approval</button>}
    </div>
  ),
}))
vi.mock("@/features/assets/components/asset-assignment-history", () => ({
  AssetAssignmentHistory: () => <div data-testid="asset-assignment-history-mock" />,
}))
vi.mock("@/features/assets/components/asset-bulk-delete-dialog", () => ({
  AssetBulkDeleteDialog: () => (
    <button data-testid="btn-bulk-delete-asset">Hapus Aset Terpilih</button>
  ),
}))
vi.mock("@/features/assets/components/asset-table", () => ({
  AssetTable: ({
    rowSelection,
    onRowSelectionChange,
  }: {
    rowSelection?: unknown
    onRowSelectionChange?: unknown
  }) => (
    <div
      data-testid="asset-table-mock"
      data-selection-enabled={String(
        rowSelection !== undefined && onRowSelectionChange !== undefined,
      )}
    />
  ),
}))
vi.mock("@/features/assets/components", () => ({
  EmployeeAssignedAssets: () => <div data-testid="employee-assigned-assets-mock" />,
}))

const sampleSummary: DashboardSummary = {
  employees: {
    total: 10,
    active: 9,
    onLeave: 1,
    inactive: 0,
    departments: [{ department: "Engineering", count: 10, percentage: 100 }],
  },
  assets: {
    total: 5,
    assigned: 3,
    available: 2,
    maintenance: 0,
    retired: 0,
    allocationRate: 60,
    totalValue: 100000000,
    categories: [{ category: "Laptop", count: 5, percentage: 100 }],
  },
  recentAssets: [],
}

const sampleEmployee: Employee = {
  id: "42",
  employeeNumber: "EMP-00042",
  fullName: "Dina Sari",
  email: "employee@emptrack.test",
  phone: "08123456789",
  department: "Engineering",
  position: "Staff Engineer",
  status: "active",
  hireDate: "2023-01-10",
  isManager: false,
  managerId: "10",
  projectId: "1",
}

const unassignedAsset: Asset = {
  id: "ast-9",
  assetTag: "AST-00009",
  name: "ThinkPad X1",
  category: "Laptop",
  model: "Gen 12",
  serialNumber: "SN-TP-9",
  status: "available",
  purchaseDate: "2025-02-01",
  purchaseCost: 28000000,
  assignedToId: null,
  assignedTo: null,
  notes: "Internal note",
}

const ROLES_MATRIX: Array<{
  role: RoleName
  canMutateEmployees: boolean
  canMutateAssets: boolean
  isSelfScoped: boolean
}> = [
  {
    role: ROLE_NAMES.SuperAdmin,
    canMutateEmployees: true,
    canMutateAssets: true,
    isSelfScoped: false,
  },
  {
    role: ROLE_NAMES.HrStaff,
    canMutateEmployees: true,
    canMutateAssets: false,
    isSelfScoped: false,
  },
  {
    role: ROLE_NAMES.InventoryStaff,
    canMutateEmployees: false,
    canMutateAssets: true,
    isSelfScoped: false,
  },
  {
    role: ROLE_NAMES.Manager,
    canMutateEmployees: false,
    canMutateAssets: false,
    isSelfScoped: false,
  },
  {
    role: ROLE_NAMES.Employee,
    canMutateEmployees: false,
    canMutateAssets: false,
    isSelfScoped: true,
  },
]

describe("RBAC 5-Role UI Visibility Matrix (EMPTRACK-191)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(nuqsModule.useQueryState).mockImplementation((key) => {
      if (key === "page") {
        return [1, vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      if (key === "view") {
        return ["paginated", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
      }
      return ["", vi.fn()] as unknown as ReturnType<typeof nuqsModule.useQueryState>
    })
    vi.spyOn(dashboardHook, "useDashboardSummary").mockReturnValue({
      data: sampleSummary,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof dashboardHook.useDashboardSummary>)
  })

  describe.each(ROLES_MATRIX)(
    "role: $role",
    ({ role, canMutateEmployees, canMutateAssets, isSelfScoped }) => {
      const user = createTestUser(role)

      it("gates Dashboard create actions and financial card properly", () => {
        const html = renderToStaticMarkup(
          <AuthProvider user={user}>
            <DashboardView initialData={sampleSummary} />
          </AuthProvider>,
        )

        expect(html.includes('data-testid="btn-create-employee"')).toBe(canMutateEmployees)
        expect(html.includes('data-testid="btn-create-asset"')).toBe(canMutateAssets)

        if (isSelfScoped) {
          expect(html).toContain('data-testid="stat-card-my-profile"')
          expect(html).toContain('data-testid="stat-card-my-assets"')
          expect(html).not.toContain('data-testid="stat-card-total-valuation"')
        } else {
          expect(html).toContain('data-testid="stat-card-total-valuation"')
        }
      })

      it("gates EmployeeDetailView edit/delete buttons and manager link properly", () => {
        const html = renderToStaticMarkup(
          <AuthProvider user={user}>
            <EmployeeDetailView employee={sampleEmployee} />
          </AuthProvider>,
        )

        expect(html.includes('data-testid="btn-edit-employee"')).toBe(canMutateEmployees)
        expect(html.includes('data-testid="btn-delete-employee"')).toBe(canMutateEmployees)
        expect(html.includes('data-testid="self-profile-badge"')).toBe(isSelfScoped)
        expect(html.includes('href="/employees/10"')).toBe(!isSelfScoped)
        const canSubmitForSampleEmployee =
          role === ROLE_NAMES.SuperAdmin ||
          role === ROLE_NAMES.HrStaff ||
          role === ROLE_NAMES.Employee
        expect(html.includes('data-testid="employee-request-leave-button"')).toBe(
          canSubmitForSampleEmployee,
        )
        expect(html.includes('data-testid="employee-request-promotion-button"')).toBe(
          canSubmitForSampleEmployee,
        )
        expect(html.includes('data-testid="employee-request-equipment-button"')).toBe(
          canSubmitForSampleEmployee,
        )
      })

      it("gates AssetDetailView edit/delete/assign buttons and sensitive fields properly", () => {
        const html = renderToStaticMarkup(
          <AuthProvider user={user}>
            <AssetDetailView asset={unassignedAsset} />
          </AuthProvider>,
        )

        expect(html.includes('data-testid="asset-detail-edit-button"')).toBe(canMutateAssets)
        expect(html.includes('data-testid="btn-delete-asset"')).toBe(canMutateAssets)
        expect(html.includes('data-testid="asset-assign-button"')).toBe(canMutateAssets)
        expect(html.includes('data-testid="asset-request-assignment-button"')).toBe(true)
        expect(html.includes('data-testid="asset-detail-purchase-cost"')).toBe(!isSelfScoped)
        expect(html.includes("Internal note")).toBe(!isSelfScoped)
      })

      it("gates Employee table row selection and columns properly", () => {
        const viewHtml = renderToStaticMarkup(
          <AuthProvider user={user}>
            <EmployeeViewContainer />
          </AuthProvider>,
        )
        expect(viewHtml).toContain(`data-selection-enabled="${String(canMutateEmployees)}"`)

        const cols = getEmployeeColumns({ canSelect: canMutateEmployees })
        const hasSelect = cols.some((col) => col.id === "select")
        expect(hasSelect).toBe(canMutateEmployees)
      })

      it("gates Asset table row selection, cost column, and bulk bar properly", () => {
        const viewHtml = renderToStaticMarkup(
          <AuthProvider user={user}>
            <AssetViewContainer initialRowSelection={{ "ast-1": true }} />
          </AuthProvider>,
        )
        expect(viewHtml).toContain(`data-selection-enabled="${String(canMutateAssets)}"`)
        expect(viewHtml.includes('data-testid="asset-bulk-actions-bar"')).toBe(canMutateAssets)

        const cols = getAssetColumns({ canSelect: canMutateAssets, showCost: !isSelfScoped })
        expect(cols.some((col) => col.id === "select")).toBe(canMutateAssets)
        expect(cols.some((col) => "accessorKey" in col && col.accessorKey === "purchaseCost")).toBe(
          !isSelfScoped,
        )
      })
    },
  )
})
