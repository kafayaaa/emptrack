import { apiClient } from "@/lib/api-client"
import {
  authSessionResponseSchema,
  logoutResponseSchema,
  type AuthSessionResponse,
  type LoginCredentials,
  type LogoutResponse,
} from "../schema/auth.schema"

export async function loginWithCredentials(
  credentials: LoginCredentials,
): Promise<AuthSessionResponse> {
  return apiClient.post<AuthSessionResponse>("/api/auth/login", credentials, {
    schema: authSessionResponseSchema,
  })
}

export async function getCurrentSession(signal?: AbortSignal): Promise<AuthSessionResponse> {
  return apiClient.get<AuthSessionResponse>("/api/auth/me", {
    schema: authSessionResponseSchema,
    signal,
  })
}

export async function logoutSession(): Promise<LogoutResponse> {
  return apiClient.post<LogoutResponse>("/api/auth/logout", undefined, {
    schema: logoutResponseSchema,
  })
}
