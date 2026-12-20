import React from "react"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import EmployeePage, { generateMetadata } from "./page"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import * as authServerModule from "@/features/auth/api/auth.server"
import { createTestUser } from "@/test/auth-test-utils"
import { withIntl } from "@/test/i18n-test-utils"

const mockRedirect = vi.fn()
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mockRedirect(url)
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

vi.mock("@/features/auth/api/auth.server", () => ({
  getCurrentUserServer: vi.fn(),
}))

vi.mock("@/features/employees", () => ({
  EmployeeViewContainer: () => (
    <div data-testid="employee-view-container">EmployeeViewContainer</div>
  ),
  EmployeeTableSkeleton: () => <div data-testid="employee-table-skeleton">Skeleton</div>,
  EmployeeCreateDialog: () => <button type="button">Tambah Karyawan</button>,
}))

vi.mock("@/features/employees/components/employee-create-dialog", () => ({
  EmployeeCreateDialog: () => <button type="button">Tambah Karyawan</button>,
}))

describe("EmployeePage", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(
      createTestUser(ROLE_NAMES.SuperAdmin),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("has correct page title metadata", async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe("Karyawan")
  })

  it("renders heading, description, create dialog button, and benchmark link in non-production", async () => {
    vi.stubEnv("NODE_ENV", "development")
    const user = createTestUser(ROLE_NAMES.HrStaff)
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

    const pageJsx = await EmployeePage()
    const html = renderToStaticMarkup(withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>))

    expect(html).toContain("Karyawan</h1>")
    expect(html).toContain("Kelola direktori karyawan organisasi dan pantau status kepegawaian.")
    expect(html).toContain("Tambah Karyawan")
    expect(html).toContain("Tolok Ukur Virtualisasi (10k)")
    expect(html).toContain("/employees/benchmark")
  })

  it("hides benchmark link in production (EMPTRACK-189)", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const user = createTestUser(ROLE_NAMES.SuperAdmin)
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

    const pageJsx = await EmployeePage()
    const html = renderToStaticMarkup(withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>))

    expect(html).toContain("Karyawan</h1>")
    expect(html).not.toContain("Tolok Ukur Virtualisasi (10k)")
    expect(html).not.toContain("/employees/benchmark")
  })

  it("hides create button for Inventory Staff and Manager (EMPTRACK-191)", async () => {
    for (const role of [ROLE_NAMES.InventoryStaff, ROLE_NAMES.Manager]) {
      const user = createTestUser(role)
      vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

      const pageJsx = await EmployeePage()
      const html = renderToStaticMarkup(
        withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>),
      )

      expect(html).toContain("Karyawan</h1>")
      expect(html).not.toContain("Tambah Karyawan")
    }
  })

  it("redirects self-scoped Employee to their own profile /employees/:id (EMPTRACK-191)", async () => {
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(
      createTestUser(ROLE_NAMES.Employee, { employeeId: "42" }),
    )

    await expect(EmployeePage()).rejects.toThrow("NEXT_REDIRECT:/employees/42")
    expect(mockRedirect).toHaveBeenCalledWith("/employees/42")
  })

  it("shows unlinked profile notice for self-scoped Employee without employeeId (EMPTRACK-191)", async () => {
    const user = createTestUser(ROLE_NAMES.Employee, { employeeId: null })
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

    const pageJsx = await EmployeePage()
    const html = renderToStaticMarkup(withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>))

    expect(html).toContain('data-testid="employee-unlinked-profile"')
    expect(html).not.toContain("Tambah Karyawan")
    expect(html).not.toContain('data-testid="employee-view-container"')
  })
})
