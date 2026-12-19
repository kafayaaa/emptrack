import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { EmployeeDetailView } from "./employee-detail-view"
import { EmployeeDetailSkeleton } from "./employee-detail-skeleton"
import { EmployeeDetailContainer } from "./employee-detail-container"
import * as hooksModule from "../hooks/use-employee"
import { ApiError } from "@/lib/api-client"
import type { Employee } from "../types"

vi.mock("../hooks/use-update-employee", () => ({
  useUpdateEmployee: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}))

vi.mock("../hooks/use-delete-employee", () => ({
  useDeleteEmployee: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}))

vi.mock("@/features/assets/components", () => ({
  EmployeeAssignedAssets: ({ employeeId }: { employeeId: string; employeeName?: string }) => (
    <div data-testid="employee-assigned-assets-mock">
      <h2>Assigned Assets &amp; Hardware</h2>
      <a href={`/assets?assignedToId=${employeeId}`}>Browse Inventory Catalog</a>
    </div>
  ),
}))

vi.mock("./employee-edit-dialog", () => ({
  EmployeeEditDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="employee-edit-dialog-mock">{trigger || <button>Edit Data</button>}</div>
  ),
}))

vi.mock("./employee-delete-dialog", () => ({
  EmployeeDeleteDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="employee-delete-dialog-mock">{trigger || <button>Hapus Data</button>}</div>
  ),
}))

vi.mock("@/features/approvals/components/approval-request-dialog", () => ({
  ApprovalRequestDialog: ({ trigger }: { trigger?: React.ReactNode }) => (
    <div data-testid="approval-request-dialog-mock">
      {trigger || <button>Ajukan Approval</button>}
    </div>
  ),
}))

const mockEmployee: Employee = {
  id: "1",
  employeeNumber: "EMP-00001",
  fullName: "Daruna Daruna Oktovian",
  email: "daruna.daruna.oktovian.1@emptrack.test",
  phone: "0849 938 826",
  department: "Engineering",
  position: "Manager",
  status: "active",
  hireDate: "2017-01-18",
  isManager: true,
  managerId: null,
  projectId: "1281",
  project: {
    id: "1281",
    projectCode: "CORE-PLATFORM",
    name: "Core Platform Redesign",
  },
  manager: null,
}

describe("EmployeeDetailSkeleton", () => {
  it("merender skeleton loading dengan semantic role status dan aria-busy", () => {
    const html = renderToStaticMarkup(<EmployeeDetailSkeleton />)
    expect(html).toContain('data-testid="employee-detail-skeleton"')
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('aria-label="Loading employee details"')
    expect(html).toContain("Loading employee details...")
  })
})

describe("EmployeeDetailView", () => {
  const adminUser = createTestUser(ROLE_NAMES.SuperAdmin)

  it("merender informasi detail employee lengkap dengan struktur semantic HTML yang kaya", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailView employee={mockEmployee} />
      </AuthProvider>,
    )

    // Heading utama
    expect(html).toContain("<h1")
    expect(html).toContain("Daruna Daruna Oktovian</h1>")

    // Navigasi
    expect(html).toContain('<nav aria-label="Back navigation"')

    // Sub-heading dan section semantik
    expect(html).toContain('aria-labelledby="employment-details-title"')
    expect(html).toContain('id="employment-details-title"')
    expect(html).toContain('aria-labelledby="role-hierarchy-title"')
    expect(html).toContain('aria-labelledby="contact-identification-title"')

    // Description List (<dl>, <dt>, <dd>)
    expect(html).toContain("<dl")
    expect(html).toContain("Department</dt>")
    expect(html).toContain("Position</dt>")
    expect(html).toContain("Hire Date</dt>")
    expect(html).toContain("Role Level</dt>")
    expect(html).toContain("Direct Manager</dt>")
    expect(html).toContain("Assigned Project</dt>")
    expect(html).toContain("Employee ID</dt>")

    // Semantic <time> element
    expect(html).toContain('<time dateTime="2017-01-18"')

    // Content verification: real project object without hardcoded PRJ- prefix
    expect(html).toContain("EMP-00001")
    expect(html).toContain("Engineering")
    expect(html).toContain("Manager")
    expect(html).toContain("Active")
    expect(html).toContain("Core Platform Redesign")
    expect(html).toContain("CORE-PLATFORM")
    expect(html).not.toContain("PRJ-1281")
    expect(html).not.toContain("Active Assignment")
    expect(html).toContain("None (Top-level)")
    expect(html).toContain(`mailto:${mockEmployee.email}`)
    expect(html).toContain(`tel:${mockEmployee.phone}`)
    expect(html).toContain("Edit Data")
    expect(html).toContain("Hapus Data")
    expect(html).toContain("DO") // Initials

    // Avatar layout (EMPTRACK-56)
    expect(html).toContain('data-slot="avatar"')
    expect(html).toContain('data-size="xl"')
    expect(html).toContain('data-slot="avatar-fallback"')
    expect(html).toContain('aria-label="Avatar for Daruna Daruna Oktovian"')

    // Card structure (EMPTRACK-56)
    expect(html).toContain('data-slot="card"')

    // Tabs layout & accessibility (EMPTRACK-56 & EMPTRACK-57)
    expect(html).toContain('role="tablist"')
    expect(html).toContain('role="tab"')
    expect(html).toContain('role="tabpanel"')
    expect(html).toContain("Overview")
    expect(html).toContain("Projects")
    expect(html).toContain("&amp; Team")
    expect(html).toContain("Assets")
    expect(html).toContain("&amp; Inventory")
    expect(html).toContain("Activity")
    expect(html).toContain("Log")

    // Additional tab panels content (no fictitious timeline)
    expect(html).toContain("Project Assignment")
    expect(html).toContain("Reporting &amp; Team Hierarchy")
    expect(html).toContain("Assigned Assets &amp; Hardware")
    expect(html).toContain("Browse Inventory Catalog")
    expect(html).toContain("Activity &amp; Profile History")
    expect(html).toContain('data-testid="employee-activity-empty"')
    expect(html).not.toContain("Account Created &amp; Onboarded")
    expect(html).not.toContain("Record Status Verified")
  })

  it("menerapkan kelas tata letak responsif untuk mobile dan desktop (EMPTRACK-57)", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailView employee={mockEmployee} />
      </AuthProvider>,
    )

    // Hero Profile Card padding responsif (p-4 di mobile, p-6 di sm/desktop)
    expect(html).toContain("p-4")
    expect(html).toContain("sm:p-6")

    // Contact action buttons responsif (w-full di mobile, sm:w-auto di desktop)
    expect(html).toContain("w-full")
    expect(html).toContain("sm:w-auto")

    // Segmented tabs responsif (grid grid-cols-4 di mobile, sm:inline-flex)
    expect(html).toContain("grid-cols-4")
    expect(html).toContain("sm:inline-flex")

    // Truncate email responsif
    expect(html).toContain("max-w-[170px]")
    expect(html).toContain("sm:max-w-[280px]")
  })

  it("merender objek manajer asli tanpa prefix EMP- hardcoded dan fallback ID jika relasi belum dimuat", () => {
    const staffEmployee: Employee = {
      ...mockEmployee,
      id: "42",
      fullName: "Staff Member",
      isManager: false,
      managerId: "7",
      manager: {
        id: "7",
        employeeNumber: "MGR-77",
        fullName: "Budi Lead",
      },
      project: null,
    }

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailView employee={staffEmployee} />
      </AuthProvider>,
    )

    expect(html).toContain("Individual Contributor")
    expect(html).toContain("Budi Lead")
    expect(html).toContain("MGR-77")
    expect(html).toContain('href="/employees/7"')
    expect(html).not.toContain("EMP-00007")
    expect(html).toContain("ID #1281")
    expect(html).not.toContain("PRJ-1281")
  })
})

describe("EmployeeDetailContainer", () => {
  const adminUser = createTestUser(ROLE_NAMES.SuperAdmin)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("merender skeleton saat status query sedang loading", () => {
    vi.spyOn(hooksModule, "useEmployee").mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof hooksModule.useEmployee>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailContainer id="1" />
      </AuthProvider>,
    )
    expect(html).toContain('data-testid="employee-detail-skeleton"')
  })

  it("merender tampilan not found dengan role region saat error 404", () => {
    vi.spyOn(hooksModule, "useEmployee").mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError(404, "Not Found"),
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof hooksModule.useEmployee>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailContainer id="999" />
      </AuthProvider>,
    )
    expect(html).toContain('data-testid="employee-detail-not-found"')
    expect(html).toContain('role="region"')
    expect(html).toContain("Employee Not Found")
  })

  it("merender tampilan error dengan role alert saat terjadi error lain", () => {
    vi.spyOn(hooksModule, "useEmployee").mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("Network Error"),
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof hooksModule.useEmployee>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailContainer id="1" />
      </AuthProvider>,
    )
    expect(html).toContain('data-testid="employee-detail-error"')
    expect(html).toContain('role="alert"')
    expect(html).toContain("Unable to Load Employee Details")
    expect(html).toContain("Network Error")
  })

  it("merender EmployeeDetailView saat data berhasil dimuat", () => {
    vi.spyOn(hooksModule, "useEmployee").mockReturnValue({
      data: mockEmployee,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof hooksModule.useEmployee>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailContainer id="1" />
      </AuthProvider>,
    )
    expect(html).toContain(`data-testid="employee-detail-${mockEmployee.id}"`)
    expect(html).toContain("Daruna Daruna Oktovian")
  })

  it("meneruskan initialData SSR ke useEmployee untuk mencegah double-fetch", () => {
    const spy = vi.spyOn(hooksModule, "useEmployee").mockReturnValue({
      data: mockEmployee,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof hooksModule.useEmployee>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <EmployeeDetailContainer id="1" initialData={mockEmployee} />
      </AuthProvider>,
    )
    expect(spy).toHaveBeenCalledWith("1", { initialData: mockEmployee })
    expect(html).toContain(`data-testid="employee-detail-${mockEmployee.id}"`)
  })
})
