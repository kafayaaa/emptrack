import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  changePassword,
  getActiveSessions,
  getProfile,
  logoutAllSessions,
  revokeSession,
  updateProfile,
} from "../api/profile.api"
import { profileKeys } from "../api/profile-keys"
import type { ProfileResponse } from "../schema/profile.schema"

export function useProfile(initialData?: ProfileResponse) {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: ({ signal }) => getProfile(signal),
    initialData,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(profileKeys.me(), updated)
      void queryClient.invalidateQueries({ queryKey: profileKeys.me() })
    },
  })
}

export function useChangePassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: profileKeys.sessions() })
    },
  })
}

export function useActiveSessions(enabled = true) {
  return useQuery({
    queryKey: profileKeys.sessions(),
    queryFn: ({ signal }) => getActiveSessions(signal),
    enabled,
  })
}

export function useRevokeSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: revokeSession,
    onSuccess: (res) => {
      if (!res.revokedCurrent) {
        void queryClient.invalidateQueries({ queryKey: profileKeys.sessions() })
      }
    },
  })
}

export function useLogoutAllSessions() {
  return useMutation({
    mutationFn: logoutAllSessions,
  })
}
