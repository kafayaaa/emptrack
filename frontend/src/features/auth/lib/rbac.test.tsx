import React from "react"
import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AuthProvider, useAuth, useHasRole, usePermission } from "../components/auth-provider"
import { Can } from "../components/can"
import {
  PERMISSIONS,
  ROLE_NAMES,
  getPrimaryRoleLabel,
  getUserInitials,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  hasRole,
  isEmployeeSelfScoped,
} from "./rbac"
import { createTestUser } from "@/test/auth-test-utils"

function AuthInspector() {
  const { user, hasRole: ctxHasRole, isEmployeeSelfScoped: selfScoped } = useAuth()
  const canEditEmployees = usePermission(PERMISSIONS.employeesUpdate)
  const isHr = useHasRole(ROLE_NAMES.HrStaff)
  return (
    <div>
      <span data-testid="user-name">{user.name}</span>
      <span data-testid="can-edit-emp">{String(canEditEmployees)}</span>
      <span data-testid="is-hr">{String(isHr)}</span>
      <span data-testid="ctx-is-hr">{String(ctxHasRole(ROLE_NAMES.HrStaff))}</span>
      <span data-testid="self-scoped">{String(selfScoped)}</span>
    </div>
  )
}

describe("RBAC helpers, AuthProvider, and <Can> (EMPTRACK-191)", () => {
  const superAdmin = createTestUser(ROLE_NAMES.SuperAdmin, { permissions: [] })
  const hrStaff = createTestUser(ROLE_NAMES.HrStaff)
  const inventoryStaff = createTestUser(ROLE_NAMES.InventoryStaff)
  const employee = createTestUser(ROLE_NAMES.Employee)
  const dualRoleEmployee = createTestUser(ROLE_NAMES.Manager, {
    roles: [ROLE_NAMES.Manager, ROLE_NAMES.Employee],
  })

  it("Super Admin bypasses permission checks even if permissions array is empty", () => {
    expect(hasPermission(superAdmin, PERMISSIONS.employeesDelete)).toBe(true)
    expect(hasAnyPermission(superAdmin, [PERMISSIONS.assetsAssign])).toBe(true)
    expect(
      hasAllPermissions(superAdmin, [PERMISSIONS.employeesCreate, PERMISSIONS.assetsDelete]),
    ).toBe(true)
    expect(hasRole(superAdmin, ROLE_NAMES.HrStaff)).toBe(false)
    expect(hasRole(superAdmin, ROLE_NAMES.SuperAdmin)).toBe(true)
  })

  it("isEmployeeSelfScoped returns true only for Employee without privileged roles", () => {
    expect(isEmployeeSelfScoped(employee)).toBe(true)
    expect(isEmployeeSelfScoped(dualRoleEmployee)).toBe(false)
    expect(isEmployeeSelfScoped(hrStaff)).toBe(false)
    expect(isEmployeeSelfScoped(inventoryStaff)).toBe(false)
    expect(isEmployeeSelfScoped(superAdmin)).toBe(false)
    expect(isEmployeeSelfScoped(null)).toBe(false)
  })

  it("computes initials and primary role label correctly", () => {
    expect(getUserInitials("Rina Wulandari")).toBe("RW")
    expect(getUserInitials("Manager")).toBe("MA")
    expect(getUserInitials("  Rizqi Kafa Muntaqa ")).toBe("RM")
    expect(getUserInitials("")).toBe("U")
    expect(getPrimaryRoleLabel([ROLE_NAMES.Employee, ROLE_NAMES.Manager])).toBe(ROLE_NAMES.Manager)
    expect(getPrimaryRoleLabel([])).toBe("User")
  })

  it("useAuth fails loudly outside AuthProvider", () => {
    expect(() => renderToStaticMarkup(<AuthInspector />)).toThrow(
      "useAuth harus digunakan di dalam <AuthProvider>.",
    )
  })

  it("AuthProvider exposes user, permissions, roles, and self-scoping via hooks", () => {
    const html = renderToStaticMarkup(
      <AuthProvider user={hrStaff}>
        <AuthInspector />
      </AuthProvider>,
    )

    expect(html).toContain("Rina Wulandari")
    expect(html).toContain('data-testid="can-edit-emp">true</span>')
    expect(html).toContain('data-testid="is-hr">true</span>')
    expect(html).toContain('data-testid="ctx-is-hr">true</span>')
    expect(html).toContain('data-testid="self-scoped">false</span>')
  })

  it("<Can> renders children only when rules pass and fails closed when omitted", () => {
    const allowedHtml = renderToStaticMarkup(
      <AuthProvider user={hrStaff}>
        <Can permission={PERMISSIONS.employeesCreate} fallback={<span>Denied</span>}>
          <span>Allowed</span>
        </Can>
      </AuthProvider>,
    )
    expect(allowedHtml).toContain("Allowed")
    expect(allowedHtml).not.toContain("Denied")

    const deniedHtml = renderToStaticMarkup(
      <AuthProvider user={hrStaff}>
        <Can permission={PERMISSIONS.assetsCreate} fallback={<span>Denied</span>}>
          <span>Allowed</span>
        </Can>
      </AuthProvider>,
    )
    expect(deniedHtml).toContain("Denied")
    expect(deniedHtml).not.toContain("Allowed")

    const noRuleHtml = renderToStaticMarkup(
      <AuthProvider user={superAdmin}>
        <Can fallback={<span>Closed</span>}>
          <span>ShouldNotRender</span>
        </Can>
      </AuthProvider>,
    )
    expect(noRuleHtml).toContain("Closed")
    expect(noRuleHtml).not.toContain("ShouldNotRender")
  })
})
