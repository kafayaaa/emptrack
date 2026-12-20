import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { EmployeeFilters } from "./employee-filters"

vi.mock("@/features/master-data/hooks/use-master-data", () => ({
  useDepartments: () => ({
    data: {
      data: [{ id: "1", name: "Engineering", code: "ENG" }],
      meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
    },
    isLoading: false,
    isError: false,
  }),
  usePositions: () => ({
    data: {
      data: [{ id: "11", departmentId: "1", title: "Frontend Developer", level: 1 }],
      meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
    },
    isLoading: false,
    isError: false,
  }),
  useProjects: () => ({
    data: {
      data: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useProject: () => ({
    data: {
      id: "42",
      projectCode: "PRJ-0042",
      name: "Cloud Migration",
      departmentId: "1",
      status: "active",
      startDate: "2025-01-01",
    },
  }),
}))

describe("EmployeeFilters component", () => {
  it("renders all five filters (Departemen, Posisi, Status, Proyek, Peran) without Reset Filter when empty", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={createTestUser(ROLE_NAMES.HrStaff)}>
        <EmployeeFilters
          filters={{ department: "", position: "", status: "", projectId: "", isManager: "" }}
          onFiltersChange={vi.fn()}
        />
      </AuthProvider>,
    )

    expect(html).toContain("Departemen:")
    expect(html).toContain("Posisi:")
    expect(html).toContain("Status:")
    expect(html).toContain("Proyek:")
    expect(html).toContain("Peran:")
    expect(html).toContain("Semua Departemen")
    expect(html).toContain("Semua Posisi")
    expect(html).toContain("Semua Status")
    expect(html).toContain("Semua Proyek")
    expect(html).toContain("Semua Peran")
    expect(html).not.toContain("Reset Filter")
  })

  it("renders active filter values and Reset Filter button when any filter is active", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={createTestUser(ROLE_NAMES.HrStaff)}>
        <EmployeeFilters
          filters={{
            department: "Engineering",
            position: "Frontend Developer",
            status: "active",
            projectId: "42",
            isManager: "true",
          }}
          onFiltersChange={vi.fn()}
        />
      </AuthProvider>,
    )

    expect(html).toContain("PRJ-0042 — Cloud Migration")
    expect(html).toContain("Manajer")
    expect(html).toContain("Reset Filter")
  })

  it("hides Posisi filter for Inventory Staff lacking positions.view", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={createTestUser(ROLE_NAMES.InventoryStaff)}>
        <EmployeeFilters filters={{}} onFiltersChange={vi.fn()} />
      </AuthProvider>,
    )

    expect(html).toContain("Departemen:")
    expect(html).toContain("Proyek:")
    expect(html).not.toContain("Posisi:")
  })
})
