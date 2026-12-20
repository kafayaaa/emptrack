import { apiClient } from "@/lib/api-client"
import {
  managedUserSchema,
  userListResponseSchema,
  type ManagedUser,
  type UserCreateValues,
  type UserListInputQuery,
  type UserListResponse,
  type UserRoleUpdateValues,
  type UserUpdateValues,
} from "../schema/user.schema"

export { userKeys } from "./user-keys"

export interface RequestSignalOptions {
  signal?: AbortSignal
}

export async function getUsers(
  params?: UserListInputQuery,
  options?: RequestSignalOptions,
): Promise<UserListResponse> {
  return apiClient.get<UserListResponse>("/api/users", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: userListResponseSchema,
    signal: options?.signal,
  })
}

export async function getUserById(
  id: string,
  options?: RequestSignalOptions,
): Promise<ManagedUser> {
  return apiClient.get<ManagedUser>(`/api/users/${encodeURIComponent(id)}`, {
    schema: managedUserSchema,
    signal: options?.signal,
  })
}

export async function createUser(
  data: UserCreateValues,
  options?: RequestSignalOptions,
): Promise<ManagedUser> {
  return apiClient.post<ManagedUser>("/api/users", data, {
    schema: managedUserSchema,
    signal: options?.signal,
  })
}

export async function updateUser(
  id: string,
  data: UserUpdateValues,
  options?: RequestSignalOptions,
): Promise<ManagedUser> {
  return apiClient.patch<ManagedUser>(`/api/users/${encodeURIComponent(id)}`, data, {
    schema: managedUserSchema,
    signal: options?.signal,
  })
}

export async function updateUserRole(
  id: string,
  data: UserRoleUpdateValues,
  options?: RequestSignalOptions,
): Promise<ManagedUser> {
  return apiClient.patch<ManagedUser>(`/api/users/${encodeURIComponent(id)}/role`, data, {
    schema: managedUserSchema,
    signal: options?.signal,
  })
}
