import { apiClient } from "@/lib/api-client"
import {
  changePasswordResponseSchema,
  logoutAllResponseSchema,
  profileResponseSchema,
  revokeTokenResponseSchema,
  tokensListResponseSchema,
  type ChangePasswordInput,
  type ChangePasswordResponse,
  type LogoutAllResponse,
  type ProfileResponse,
  type RevokeTokenResponse,
  type TokensListResponse,
  type UpdateProfileInput,
} from "../schema/profile.schema"

export async function getProfile(signal?: AbortSignal): Promise<ProfileResponse> {
  return apiClient.get<ProfileResponse>("/api/profile", {
    schema: profileResponseSchema,
    signal,
  })
}

export async function updateProfile(data: UpdateProfileInput): Promise<ProfileResponse> {
  return apiClient.patch<ProfileResponse>("/api/profile", data, {
    schema: profileResponseSchema,
  })
}

export async function changePassword(data: ChangePasswordInput): Promise<ChangePasswordResponse> {
  return apiClient.post<ChangePasswordResponse>("/api/auth/change-password", data, {
    schema: changePasswordResponseSchema,
  })
}

export async function getActiveSessions(signal?: AbortSignal): Promise<TokensListResponse> {
  return apiClient.get<TokensListResponse>("/api/auth/tokens", {
    schema: tokensListResponseSchema,
    signal,
  })
}

export async function revokeSession(tokenId: string): Promise<RevokeTokenResponse> {
  return apiClient.delete<RevokeTokenResponse>(`/api/auth/tokens/${encodeURIComponent(tokenId)}`, {
    schema: revokeTokenResponseSchema,
  })
}

export async function logoutAllSessions(): Promise<LogoutAllResponse> {
  return apiClient.post<LogoutAllResponse>("/api/auth/logout-all", undefined, {
    schema: logoutAllResponseSchema,
  })
}
