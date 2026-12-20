import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query"
import { toast } from "sonner"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import {
  createDepartment,
  createPosition,
  createProject,
  deleteDepartment,
  deletePosition,
  deleteProject,
  getDepartmentById,
  getDepartments,
  getPositionById,
  getPositions,
  getProjectById,
  getProjects,
  masterDataKeys,
  updateDepartment,
  updatePosition,
  updateProject,
} from "../api/master-data.api"
import type {
  Department,
  DepartmentFormValues,
  DepartmentListInputQuery,
  DepartmentListResponse,
  Position,
  PositionFormValues,
  PositionListInputQuery,
  PositionListResponse,
  Project,
  ProjectFormValues,
  ProjectListInputQuery,
  ProjectListResponse,
} from "../schema/master-data.schema"

export const MASTER_DATA_STALE_TIME = 5 * 60 * 1000
export const MASTER_DATA_GC_TIME = 10 * 60 * 1000

interface MutationOptions {
  suppressErrorToast?: boolean
}

// ── Departments ──────────────────────────────────────────────────────────────

export function useDepartments(
  params?: DepartmentListInputQuery,
  options?: Omit<
    UseQueryOptions<
      DepartmentListResponse,
      Error,
      DepartmentListResponse,
      ReturnType<typeof masterDataKeys.departments.list>
    >,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: masterDataKeys.departments.list(params),
    queryFn: ({ signal }) => getDepartments(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
    ...options,
  })
}

export function useDepartment(id: string | null | undefined, enabled = true) {
  return useQuery<Department, Error>({
    queryKey: masterDataKeys.departments.detail(id ?? ""),
    queryFn: ({ signal }) => getDepartmentById(id!, { signal }),
    enabled: Boolean(id) && enabled,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
  })
}

export function useCreateDepartment(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: DepartmentFormValues) => createDepartment(data),
    onSuccess: async (dept) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success("Departemen Ditambahkan", {
        description: `${dept.name} (${dept.code}) berhasil ditambahkan.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menambahkan Departemen", { description: err.message })
      }
    },
  })
}

export function useUpdateDepartment(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<DepartmentFormValues> }) =>
      updateDepartment(id, data),
    onSuccess: async (dept) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success("Departemen Diperbarui", {
        description: `${dept.name} (${dept.code}) berhasil diperbarui.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Memperbarui Departemen", { description: err.message })
      }
    },
  })
}

export function useDeleteDepartment(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success("Departemen Dihapus", {
        description: "Data departemen berhasil dihapus.",
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menghapus Departemen", { description: err.message })
      }
    },
  })
}

// ── Positions ────────────────────────────────────────────────────────────────

export function usePositions(
  params?: PositionListInputQuery,
  options?: Omit<
    UseQueryOptions<
      PositionListResponse,
      Error,
      PositionListResponse,
      ReturnType<typeof masterDataKeys.positions.list>
    >,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: masterDataKeys.positions.list(params),
    queryFn: ({ signal }) => getPositions(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
    ...options,
  })
}

export function usePosition(id: string | null | undefined, enabled = true) {
  return useQuery<Position, Error>({
    queryKey: masterDataKeys.positions.detail(id ?? ""),
    queryFn: ({ signal }) => getPositionById(id!, { signal }),
    enabled: Boolean(id) && enabled,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
  })
}

export function useCreatePosition(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PositionFormValues) => createPosition(data),
    onSuccess: async (pos) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Posisi Ditambahkan", {
        description: `${pos.title} berhasil ditambahkan.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menambahkan Posisi", { description: err.message })
      }
    },
  })
}

export function useUpdatePosition(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PositionFormValues> }) =>
      updatePosition(id, data),
    onSuccess: async (pos) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Posisi Diperbarui", {
        description: `${pos.title} berhasil diperbarui.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Memperbarui Posisi", { description: err.message })
      }
    },
  })
}

export function useDeletePosition(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePosition(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Posisi Dihapus", {
        description: "Data posisi berhasil dihapus.",
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menghapus Posisi", { description: err.message })
      }
    },
  })
}

// ── Projects ─────────────────────────────────────────────────────────────────

export function useProjects(
  params?: ProjectListInputQuery,
  options?: Omit<
    UseQueryOptions<
      ProjectListResponse,
      Error,
      ProjectListResponse,
      ReturnType<typeof masterDataKeys.projects.list>
    >,
    "queryKey" | "queryFn"
  >,
) {
  return useQuery({
    queryKey: masterDataKeys.projects.list(params),
    queryFn: ({ signal }) => getProjects(params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
    ...options,
  })
}

export function useProject(id: string | null | undefined, enabled = true) {
  return useQuery<Project, Error>({
    queryKey: masterDataKeys.projects.detail(id ?? ""),
    queryFn: ({ signal }) => getProjectById(id!, { signal }),
    enabled: Boolean(id) && enabled,
    staleTime: MASTER_DATA_STALE_TIME,
    gcTime: MASTER_DATA_GC_TIME,
  })
}

export function useCreateProject(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProjectFormValues) => createProject(data),
    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Proyek Ditambahkan", {
        description: `${project.projectCode} — ${project.name} berhasil ditambahkan.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menambahkan Proyek", { description: err.message })
      }
    },
  })
}

export function useUpdateProject(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ProjectFormValues> }) =>
      updateProject(id, data),
    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Proyek Diperbarui", {
        description: `${project.projectCode} — ${project.name} berhasil diperbarui.`,
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Memperbarui Proyek", { description: err.message })
      }
    },
  })
}

export function useDeleteProject(options?: MutationOptions) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success("Proyek Dihapus", {
        description: "Data proyek berhasil dihapus.",
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error("Gagal Menghapus Proyek", { description: err.message })
      }
    },
  })
}
