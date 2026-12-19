import type { AuthUser } from "@/features/auth/schema/auth.schema"
import { PERMISSIONS, ROLE_NAMES, type RoleName } from "@/features/auth/lib/rbac"

const ALL_PERMISSIONS = Object.values(PERMISSIONS)

export const TEST_ROLE_PERMISSIONS: Record<RoleName, string[]> = {
  [ROLE_NAMES.SuperAdmin]: [...ALL_PERMISSIONS],
  [ROLE_NAMES.HrStaff]: [
    PERMISSIONS.dashboardView,
    PERMISSIONS.employeesView,
    PERMISSIONS.employeesCreate,
    PERMISSIONS.employeesUpdate,
    PERMISSIONS.employeesDelete,
    PERMISSIONS.departmentsView,
    PERMISSIONS.departmentsCreate,
    PERMISSIONS.departmentsUpdate,
    PERMISSIONS.departmentsDelete,
    PERMISSIONS.positionsView,
    PERMISSIONS.positionsCreate,
    PERMISSIONS.positionsUpdate,
    PERMISSIONS.positionsDelete,
    PERMISSIONS.projectsView,
    PERMISSIONS.projectsCreate,
    PERMISSIONS.projectsUpdate,
    PERMISSIONS.projectsDelete,
    PERMISSIONS.assetsView,
    PERMISSIONS.approvalsView,
    PERMISSIONS.approvalsCreate,
    PERMISSIONS.approvalsApprove,
    PERMISSIONS.approvalsManage,
  ],
  [ROLE_NAMES.InventoryStaff]: [
    PERMISSIONS.dashboardView,
    PERMISSIONS.assetsView,
    PERMISSIONS.assetsCreate,
    PERMISSIONS.assetsUpdate,
    PERMISSIONS.assetsDelete,
    PERMISSIONS.assetsAssign,
    PERMISSIONS.assetsReturn,
    PERMISSIONS.employeesView,
    PERMISSIONS.departmentsView,
    PERMISSIONS.projectsView,
    PERMISSIONS.approvalsView,
    PERMISSIONS.approvalsCreate,
    PERMISSIONS.approvalsApprove,
  ],
  [ROLE_NAMES.Manager]: [
    PERMISSIONS.dashboardView,
    PERMISSIONS.employeesView,
    PERMISSIONS.assetsView,
    PERMISSIONS.departmentsView,
    PERMISSIONS.positionsView,
    PERMISSIONS.projectsView,
    PERMISSIONS.approvalsView,
    PERMISSIONS.approvalsCreate,
    PERMISSIONS.approvalsApprove,
  ],
  [ROLE_NAMES.Employee]: [
    PERMISSIONS.dashboardView,
    PERMISSIONS.employeesView,
    PERMISSIONS.assetsView,
    PERMISSIONS.approvalsView,
    PERMISSIONS.approvalsCreate,
  ],
}

export function createTestUser(role: RoleName, overrides: Partial<AuthUser> = {}): AuthUser {
  const defaultsByRole: Record<RoleName, Pick<AuthUser, "id" | "name" | "email" | "employeeId">> = {
    [ROLE_NAMES.SuperAdmin]: {
      id: "1",
      name: "Super Admin",
      email: "superadmin@emptrack.test",
      employeeId: null,
    },
    [ROLE_NAMES.HrStaff]: {
      id: "2",
      name: "Rina Wulandari",
      email: "hr@emptrack.test",
      employeeId: null,
    },
    [ROLE_NAMES.InventoryStaff]: {
      id: "3",
      name: "Bagus Pratama",
      email: "inventory@emptrack.test",
      employeeId: null,
    },
    [ROLE_NAMES.Manager]: {
      id: "4",
      name: "Hendra Wijaya",
      email: "manager@emptrack.test",
      employeeId: "10",
    },
    [ROLE_NAMES.Employee]: {
      id: "5",
      name: "Dina Sari",
      email: "employee@emptrack.test",
      employeeId: "42",
    },
  }

  return {
    ...defaultsByRole[role],
    isActive: true,
    roles: [role],
    permissions: [...TEST_ROLE_PERMISSIONS[role]],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  }
}
