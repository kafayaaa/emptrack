import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { DepartmentsManager } from "./departments-manager"
import { PositionsManager } from "./positions-manager"
import { ProjectsManager } from "./projects-manager"

vi.mock("../hooks/use-master-data", () => ({
  useDepartments: () => ({
    data: {
      data: [{ id: "1", name: "Engineering", code: "ENG", positionsCount: 7, projectsCount: 3 }],
      meta: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  usePositions: () => ({
    data: {
      data: [
        {
          id: "10",
          departmentId: "1",
          title: "Backend Developer",
          level: 1,
          department: { id: "1", name: "Engineering", code: "ENG" },
        },
      ],
      meta: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useProjects: () => ({
    data: {
      data: [
        {
          id: "99",
          projectCode: "PRJ-0099",
          name: "Cloud Migration",
          departmentId: "1",
          status: "active",
          startDate: "2026-01-15",
          department: { id: "1", name: "Engineering", code: "ENG" },
        },
      ],
      meta: { page: 1, pageSize: 15, total: 1, totalPages: 1 },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteDepartment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdatePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeletePosition: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateProject: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateProject: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProject: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

function renderWithAuth(role: (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES], node: React.ReactNode) {
  const client = new QueryClient()
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AuthProvider user={createTestUser(role)}>{node}</AuthProvider>
    </QueryClientProvider>,
  )
}

describe("Master Data management UI RBAC gating (EMPTRACK-197)", () => {
  it("DepartmentsManager shows create/edit/delete for HR Staff and hides them for Manager", () => {
    const hrHtml = renderWithAuth(ROLE_NAMES.HrStaff, <DepartmentsManager />)
    expect(hrHtml).toContain("Engineering")
    expect(hrHtml).toContain('data-testid="btn-create-department"')
    expect(hrHtml).toContain("Edit departemen Engineering")
    expect(hrHtml).toContain("Hapus departemen Engineering")

    const managerHtml = renderWithAuth(ROLE_NAMES.Manager, <DepartmentsManager />)
    expect(managerHtml).toContain("Engineering")
    expect(managerHtml).not.toContain('data-testid="btn-create-department"')
    expect(managerHtml).not.toContain("Edit departemen Engineering")
    expect(managerHtml).not.toContain("Hapus departemen Engineering")
  })

  it("PositionsManager renders level labels and gates write actions", () => {
    const hrHtml = renderWithAuth(ROLE_NAMES.HrStaff, <PositionsManager />)
    expect(hrHtml).toContain("Backend Developer")
    expect(hrHtml).toContain("Level 1 — Staff / IC")
    expect(hrHtml).toContain('data-testid="btn-create-position"')

    const managerHtml = renderWithAuth(ROLE_NAMES.Manager, <PositionsManager />)
    expect(managerHtml).not.toContain('data-testid="btn-create-position"')
  })

  it("ProjectsManager renders status badge, sortable headers, and gates write actions", () => {
    const hrHtml = renderWithAuth(ROLE_NAMES.HrStaff, <ProjectsManager />)
    expect(hrHtml).toContain("PRJ-0099")
    expect(hrHtml).toContain("Cloud Migration")
    expect(hrHtml).toContain("Aktif")
    expect(hrHtml).toContain('data-testid="btn-create-project"')

    const invHtml = renderWithAuth(ROLE_NAMES.InventoryStaff, <ProjectsManager />)
    expect(invHtml).not.toContain('data-testid="btn-create-project"')
  })
})
