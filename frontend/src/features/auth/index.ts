export { LoginForm } from "./components/login-form"
export {
  AuthProvider,
  useAuth,
  usePermission,
  useHasRole,
  type AuthContextValue,
  type AuthProviderProps,
} from "./components/auth-provider"
export { Can, type CanProps } from "./components/can"
export {
  ROLE_NAMES,
  PERMISSIONS,
  hasRole,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  isEmployeeSelfScoped,
  getUserInitials,
  getPrimaryRoleLabel,
  type RoleName,
  type Permission,
} from "./lib/rbac"
export { completeLogoutRedirect, performLogoutRedirect } from "./lib/logout"
export { loginWithCredentials, getCurrentSession, logoutSession } from "./api/auth.api"
export {
  loginCredentialsSchema,
  authUserSchema,
  authSessionResponseSchema,
  logoutResponseSchema,
  type LoginCredentials,
  type AuthUser,
  type AuthSessionResponse,
  type LogoutResponse,
} from "./schema/auth.schema"
