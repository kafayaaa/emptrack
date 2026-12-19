import type { AuthUser } from "../schema/auth.schema"

export const ROLE_NAMES = {
  SuperAdmin: "Super Admin",
  HrStaff: "HR Staff",
  InventoryStaff: "Inventory Staff",
  Manager: "Manager",
  Employee: "Employee",
} as const

export type RoleName = (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES]

const PRIVILEGED_ROLES: readonly string[] = [
  ROLE_NAMES.SuperAdmin,
  ROLE_NAMES.HrStaff,
  ROLE_NAMES.InventoryStaff,
  ROLE_NAMES.Manager,
]

const ROLE_DISPLAY_PRIORITY: readonly string[] = [
  ROLE_NAMES.SuperAdmin,
  ROLE_NAMES.HrStaff,
  ROLE_NAMES.InventoryStaff,
  ROLE_NAMES.Manager,
  ROLE_NAMES.Employee,
]

/**
 * Selaras dengan backend Database\Seeders\RoleAndPermissionSeeder::PERMISSIONS.
 */
export const PERMISSIONS = {
  dashboardView: "dashboard.view",
  usersView: "users.view",
  usersCreate: "users.create",
  usersUpdate: "users.update",
  usersDelete: "users.delete",
  employeesView: "employees.view",
  employeesCreate: "employees.create",
  employeesUpdate: "employees.update",
  employeesDelete: "employees.delete",
  assetsView: "assets.view",
  assetsCreate: "assets.create",
  assetsUpdate: "assets.update",
  assetsDelete: "assets.delete",
  assetsAssign: "assets.assign",
  assetsReturn: "assets.return",
  departmentsView: "departments.view",
  departmentsCreate: "departments.create",
  departmentsUpdate: "departments.update",
  departmentsDelete: "departments.delete",
  positionsView: "positions.view",
  positionsCreate: "positions.create",
  positionsUpdate: "positions.update",
  positionsDelete: "positions.delete",
  projectsView: "projects.view",
  projectsCreate: "projects.create",
  projectsUpdate: "projects.update",
  projectsDelete: "projects.delete",
  approvalsView: "approvals.view",
  approvalsCreate: "approvals.create",
  approvalsApprove: "approvals.approve",
  approvalsManage: "approvals.manage",
} as const

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

type AuthIdentity = Pick<AuthUser, "roles" | "permissions"> | null | undefined

/**
 * Mengecek apakah user memiliki role tertentu secara eksplisit.
 */
export function hasRole(user: Pick<AuthUser, "roles"> | null | undefined, role: string): boolean {
  if (!user || !role) {
    return false
  }
  return user.roles.includes(role)
}

/**
 * Mengecek apakah user memiliki permission tertentu.
 * Super Admin menerima bypass sesuai Gate::before di backend Laravel.
 */
export function hasPermission(user: AuthIdentity, permission: string): boolean {
  if (!user || !permission) {
    return false
  }
  if (hasRole(user, ROLE_NAMES.SuperAdmin)) {
    return true
  }
  return user.permissions.includes(permission)
}

/**
 * Mengecek apakah user memiliki minimal satu dari daftar permission.
 */
export function hasAnyPermission(user: AuthIdentity, permissions: readonly string[]): boolean {
  if (!user || permissions.length === 0) {
    return false
  }
  if (hasRole(user, ROLE_NAMES.SuperAdmin)) {
    return true
  }
  return permissions.some((permission) => user.permissions.includes(permission))
}

/**
 * Mengecek apakah user memiliki seluruh daftar permission.
 */
export function hasAllPermissions(user: AuthIdentity, permissions: readonly string[]): boolean {
  if (!user || permissions.length === 0) {
    return false
  }
  if (hasRole(user, ROLE_NAMES.SuperAdmin)) {
    return true
  }
  return permissions.every((permission) => user.permissions.includes(permission))
}

/**
 * Cerminan persis dari backend App\Models\User::isEmployeeSelfScoped():
 * true hanya jika user memiliki role Employee dan tidak memiliki role non-Employee lainnya.
 */
export function isEmployeeSelfScoped(user: Pick<AuthUser, "roles"> | null | undefined): boolean {
  if (!user) {
    return false
  }
  return (
    user.roles.includes(ROLE_NAMES.Employee) &&
    !user.roles.some((role) => PRIVILEGED_ROLES.includes(role))
  )
}

/**
 * Menghasilkan inisial 1–2 huruf dari nama lengkap pengguna.
 */
export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return "U"
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase()
  }
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase()
}

/**
 * Memilih label role utama berdasarkan prioritas hierarki aplikasi.
 */
export function getPrimaryRoleLabel(roles: readonly string[] | undefined): string {
  if (!roles || roles.length === 0) {
    return "User"
  }
  for (const prioritized of ROLE_DISPLAY_PRIORITY) {
    if (roles.includes(prioritized)) {
      return prioritized
    }
  }
  return roles[0] ?? "User"
}
