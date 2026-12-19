"use client"

import * as React from "react"
import { useAuth } from "./auth-provider"

export interface CanProps {
  permission?: string
  anyPermission?: readonly string[]
  allPermissions?: readonly string[]
  role?: string
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * Guard UI berbasis role dan permission.
 * Fail-closed: bila tidak ada aturan yang diberikan atau satu aturan gagal, menampilkan fallback (default null).
 */
export function Can({
  permission,
  anyPermission,
  allPermissions,
  role,
  fallback = null,
  children,
}: CanProps) {
  const { hasPermission, hasAnyPermission, hasAllPermissions, hasRole } = useAuth()

  const hasRule =
    permission !== undefined ||
    anyPermission !== undefined ||
    allPermissions !== undefined ||
    role !== undefined

  if (!hasRule) {
    return <>{fallback}</>
  }

  if (permission !== undefined && !hasPermission(permission)) {
    return <>{fallback}</>
  }

  if (anyPermission !== undefined && !hasAnyPermission(anyPermission)) {
    return <>{fallback}</>
  }

  if (allPermissions !== undefined && !hasAllPermissions(allPermissions)) {
    return <>{fallback}</>
  }

  if (role !== undefined && !hasRole(role)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
