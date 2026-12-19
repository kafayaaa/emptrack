import React from "react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import EmployeePage, { metadata } from "./page"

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
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("has correct page title metadata", () => {
    expect(metadata.title).toBe("Employees")
  })

  it("renders heading, description, create dialog button, and benchmark link in non-production", () => {
    vi.stubEnv("NODE_ENV", "development")
    const html = renderToStaticMarkup(<EmployeePage />)

    expect(html).toContain("Employees</h1>")
    expect(html).toContain("Manage and monitor all organization members")
    expect(html).toContain("Tambah Karyawan")
    expect(html).toContain("Virtualization Benchmark (10k)")
    expect(html).toContain("/employees/benchmark")
  })

  it("hides benchmark link in production (EMPTRACK-189)", () => {
    vi.stubEnv("NODE_ENV", "production")
    const html = renderToStaticMarkup(<EmployeePage />)

    expect(html).toContain("Employees</h1>")
    expect(html).not.toContain("Virtualization Benchmark (10k)")
    expect(html).not.toContain("/employees/benchmark")
  })
})
