import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query"
import { toast } from "sonner"
import {
  createUser,
  getUserById,
  getUsers,
  updateUser,
  updateUserRole,
  userKeys,
} from "../api/users.api"
import type {
  ManagedUser,
  UserCreateValues,
  UserListInputQuery,
  UserListResponse,
  UserRoleUpdateValues,
  UserUpdateValues,
} from "../schema/user.schema"

interface MutationOptions {
  suppressErrorToast?: boolean
}

export function useUsers(
  params?: UserListInputQuery,
  options?: Omit<
    UseQueryOptions<UserListResponse, Error, UserListResponse, ReturnType<typeof userKeys.list>>,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: ({ signal }) => getUsers(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    ...options,
  })
}

export function useUser(id: string | null | undefined, enabled = true) {
  return useQuery<ManagedUser, Error>({
    queryKey: userKeys.detail(id ?? ""),
    queryFn: ({ signal }) => getUserById(id!, { signal }),
    enabled: Boolean(id) && enabled,
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
  })
}

export function useCreateUser(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: UserCreateValues) => createUser(data),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success("Pengguna Dibuat", {
        description: `Akun ${user.name} (${user.email}) berhasil dibuat.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Membuat Pengguna", { description: err.message })
      }
    },
  })
}

export function useUpdateUser(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UserUpdateValues }) => updateUser(id, data),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success("Pengguna Diperbarui", {
        description: `Data akun ${user.name} berhasil diperbarui.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Memperbarui Pengguna", { description: err.message })
      }
    },
  })
}

export function useUpdateUserRole(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UserRoleUpdateValues }) =>
      updateUserRole(id, data),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all })
      toast.success("Role Diperbarui", {
        description: `Role ${user.name} berhasil diubah menjadi ${user.roles[0] ?? "-"}. Token aktif lama telah dicabut.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Mengubah Role", { description: err.message })
      }
    },
  })
}
