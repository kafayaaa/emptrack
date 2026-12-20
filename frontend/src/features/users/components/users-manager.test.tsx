import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { UsersManager } from "./users-manager"

vi.mock("@/features/employees/components/employee-picker-combobox", () => ({
  EmployeePickerCombobox: () => <div data-testid="employee-picker-mock" />,
}))

vi.mock("../hooks/use-users", () => ({
  useUsers: () => ({
    data: {
      data: [
        {
          id: "1",
          name: "Super Admin",
          email: "superadmin@emptrack.test",
          isActive: true,
          employeeId: null,
          employee: null,
          roles: ["Super Admin"],
          permissions: [],
        },
        {
          id: "5",
          name: "Dina Sari",
          email: "dina@emptrack.test",
          isActive: false,
          employeeId: "42",
          employee: { id: "42", employeeNumber: "EMP-00042", fullName: "Dina Sari" },
          roles: ["Employee"],
          permissions: [],
        },
      ],
      meta: { page: 1, pageSize: 15, total: 2, totalPages: 1 },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateUser: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateUser: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateUserRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe("UsersManager component", () => {
  it("renders user list, linked employee links, status badges, and Super Admin actions", () => {
    const client = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <AuthProvider user={createTestUser(ROLE_NAMES.SuperAdmin)}>
          <UsersManager />
        </AuthProvider>
      </QueryClientProvider>,
    )

    expect(html).toContain("Manajemen Pengguna")
    expect(html).toContain('data-testid="btn-create-user"')
    expect(html).toContain("superadmin@emptrack.test")
    expect(html).toContain("EMP-00042 — Dina Sari")
    expect(html).toContain('href="/employees/42"')
    expect(html).toContain("Belum ditautkan")
    expect(html).toContain("Aktif")
    expect(html).toContain("Nonaktif")
    expect(html).toContain("Edit pengguna Dina Sari")
    expect(html).toContain("Ubah role Dina Sari")
    expect(html).toContain("Aktifkan Dina Sari")
    expect(html).toContain("Nonaktifkan Super Admin")
  })
})
