"use client"

import * as React from "react"
import type { AuthUser } from "../schema/auth.schema"
import {
  hasAllPermissions as checkAllPermissions,
  hasAnyPermission as checkAnyPermission,
  hasPermission as checkPermission,
  hasRole as checkRole,
  isEmployeeSelfScoped as checkEmployeeSelfScoped,
} from "../lib/rbac"

export interface AuthContextValue {
  user: AuthUser
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: readonly string[]) => boolean
  hasAllPermissions: (permissions: readonly string[]) => boolean
  hasRole: (role: string) => boolean
  isEmployeeSelfScoped: boolean
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export interface AuthProviderProps {
  user: AuthUser
  children: React.ReactNode
}

export function AuthProvider({ user, children }: AuthProviderProps) {
  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      hasPermission: (permission: string) => checkPermission(user, permission),
      hasAnyPermission: (permissions: readonly string[]) => checkAnyPermission(user, permissions),
      hasAllPermissions: (permissions: readonly string[]) => checkAllPermissions(user, permissions),
      hasRole: (role: string) => checkRole(user, role),
      isEmployeeSelfScoped: checkEmployeeSelfScoped(user),
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth harus digunakan di dalam <AuthProvider>.")
  }
  return context
}

export function usePermission(permission: string): boolean {
  const { hasPermission } = useAuth()
  return hasPermission(permission)
}

export function useHasRole(role: string): boolean {
  const { hasRole } = useAuth()
  return hasRole(role)
}
