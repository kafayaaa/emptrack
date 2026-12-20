import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query"
import { useTranslations } from "next-intl"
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
  const t = useTranslations("masterData.departments")
  return useMutation({
    mutationFn: (data: DepartmentFormValues) => createDepartment(data),
    onSuccess: async (dept) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success(t("toastCreateSuccess"), {
        description: t("toastCreateDesc", { name: dept.name, code: dept.code }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastCreateError"), { description: err.message })
      }
    },
  })
}

export function useUpdateDepartment(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.departments")
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<DepartmentFormValues> }) =>
      updateDepartment(id, data),
    onSuccess: async (dept) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success(t("toastUpdateSuccess"), {
        description: t("toastUpdateDesc", { name: dept.name, code: dept.code }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastUpdateError"), { description: err.message })
      }
    },
  })
}

export function useDeleteDepartment(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.departments")
  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ])
      toast.success(t("toastDeleteSuccess"), {
        description: t("toastDeleteDesc"),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastDeleteError"), { description: err.message })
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
  const t = useTranslations("masterData.positions")
  return useMutation({
    mutationFn: (data: PositionFormValues) => createPosition(data),
    onSuccess: async (pos) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastCreateSuccess"), {
        description: t("toastCreateDesc", { title: pos.title }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastCreateError"), { description: err.message })
      }
    },
  })
}

export function useUpdatePosition(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.positions")
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PositionFormValues> }) =>
      updatePosition(id, data),
    onSuccess: async (pos) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastUpdateSuccess"), {
        description: t("toastUpdateDesc", { title: pos.title }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastUpdateError"), { description: err.message })
      }
    },
  })
}

export function useDeletePosition(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.positions")
  return useMutation({
    mutationFn: (id: string) => deletePosition(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.positions.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastDeleteSuccess"), {
        description: t("toastDeleteDesc"),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastDeleteError"), { description: err.message })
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
  const t = useTranslations("masterData.projects")
  return useMutation({
    mutationFn: (data: ProjectFormValues) => createProject(data),
    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastCreateSuccess"), {
        description: t("toastCreateDesc", { code: project.projectCode, name: project.name }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastCreateError"), { description: err.message })
      }
    },
  })
}

export function useUpdateProject(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.projects")
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ProjectFormValues> }) =>
      updateProject(id, data),
    onSuccess: async (project) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastUpdateSuccess"), {
        description: t("toastUpdateDesc", { code: project.projectCode, name: project.name }),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastUpdateError"), { description: err.message })
      }
    },
  })
}

export function useDeleteProject(options?: MutationOptions) {
  const queryClient = useQueryClient()
  const t = useTranslations("masterData.projects")
  return useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: masterDataKeys.departments.all }),
      ])
      toast.success(t("toastDeleteSuccess"), {
        description: t("toastDeleteDesc"),
      })
    },
    onError: (err: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("toastDeleteError"), { description: err.message })
      }
    },
  })
}
