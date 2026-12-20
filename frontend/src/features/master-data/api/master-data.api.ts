import { apiClient } from "@/lib/api-client"
import {
  deleteMasterDataResponseSchema,
  departmentListResponseSchema,
  departmentSchema,
  positionListResponseSchema,
  positionSchema,
  projectListResponseSchema,
  projectSchema,
  type DeleteMasterDataResponse,
  type Department,
  type DepartmentFormValues,
  type DepartmentListInputQuery,
  type DepartmentListResponse,
  type Position,
  type PositionFormValues,
  type PositionListInputQuery,
  type PositionListResponse,
  type Project,
  type ProjectFormValues,
  type ProjectListInputQuery,
  type ProjectListResponse,
} from "../schema/master-data.schema"

export { masterDataKeys } from "./master-data-keys"

export interface RequestSignalOptions {
  signal?: AbortSignal
}

// ── Departments ──────────────────────────────────────────────────────────────

export async function getDepartments(
  params?: DepartmentListInputQuery,
  options?: RequestSignalOptions,
): Promise<DepartmentListResponse> {
  return apiClient.get<DepartmentListResponse>("/api/departments", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: departmentListResponseSchema,
    signal: options?.signal,
  })
}

export async function getDepartmentById(
  id: string,
  options?: RequestSignalOptions,
): Promise<Department> {
  return apiClient.get<Department>(`/api/departments/${encodeURIComponent(id)}`, {
    schema: departmentSchema,
    signal: options?.signal,
  })
}

export async function createDepartment(
  data: DepartmentFormValues,
  options?: RequestSignalOptions,
): Promise<Department> {
  return apiClient.post<Department>("/api/departments", data, {
    schema: departmentSchema,
    signal: options?.signal,
  })
}

export async function updateDepartment(
  id: string,
  data: Partial<DepartmentFormValues>,
  options?: RequestSignalOptions,
): Promise<Department> {
  return apiClient.patch<Department>(`/api/departments/${encodeURIComponent(id)}`, data, {
    schema: departmentSchema,
    signal: options?.signal,
  })
}

export async function deleteDepartment(
  id: string,
  options?: RequestSignalOptions,
): Promise<DeleteMasterDataResponse> {
  return apiClient.delete<DeleteMasterDataResponse>(`/api/departments/${encodeURIComponent(id)}`, {
    schema: deleteMasterDataResponseSchema,
    signal: options?.signal,
  })
}

// ── Positions ────────────────────────────────────────────────────────────────

export async function getPositions(
  params?: PositionListInputQuery,
  options?: RequestSignalOptions,
): Promise<PositionListResponse> {
  return apiClient.get<PositionListResponse>("/api/positions", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: positionListResponseSchema,
    signal: options?.signal,
  })
}

export async function getPositionById(
  id: string,
  options?: RequestSignalOptions,
): Promise<Position> {
  return apiClient.get<Position>(`/api/positions/${encodeURIComponent(id)}`, {
    schema: positionSchema,
    signal: options?.signal,
  })
}

export async function createPosition(
  data: PositionFormValues,
  options?: RequestSignalOptions,
): Promise<Position> {
  return apiClient.post<Position>("/api/positions", data, {
    schema: positionSchema,
    signal: options?.signal,
  })
}

export async function updatePosition(
  id: string,
  data: Partial<PositionFormValues>,
  options?: RequestSignalOptions,
): Promise<Position> {
  return apiClient.patch<Position>(`/api/positions/${encodeURIComponent(id)}`, data, {
    schema: positionSchema,
    signal: options?.signal,
  })
}

export async function deletePosition(
  id: string,
  options?: RequestSignalOptions,
): Promise<DeleteMasterDataResponse> {
  return apiClient.delete<DeleteMasterDataResponse>(`/api/positions/${encodeURIComponent(id)}`, {
    schema: deleteMasterDataResponseSchema,
    signal: options?.signal,
  })
}

// ── Projects ─────────────────────────────────────────────────────────────────

export async function getProjects(
  params?: ProjectListInputQuery,
  options?: RequestSignalOptions,
): Promise<ProjectListResponse> {
  return apiClient.get<ProjectListResponse>("/api/projects", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: projectListResponseSchema,
    signal: options?.signal,
  })
}

export async function getProjectById(id: string, options?: RequestSignalOptions): Promise<Project> {
  return apiClient.get<Project>(`/api/projects/${encodeURIComponent(id)}`, {
    schema: projectSchema,
    signal: options?.signal,
  })
}

export async function createProject(
  data: ProjectFormValues,
  options?: RequestSignalOptions,
): Promise<Project> {
  return apiClient.post<Project>("/api/projects", data, {
    schema: projectSchema,
    signal: options?.signal,
  })
}

export async function updateProject(
  id: string,
  data: Partial<ProjectFormValues>,
  options?: RequestSignalOptions,
): Promise<Project> {
  return apiClient.patch<Project>(`/api/projects/${encodeURIComponent(id)}`, data, {
    schema: projectSchema,
    signal: options?.signal,
  })
}

export async function deleteProject(
  id: string,
  options?: RequestSignalOptions,
): Promise<DeleteMasterDataResponse> {
  return apiClient.delete<DeleteMasterDataResponse>(`/api/projects/${encodeURIComponent(id)}`, {
    schema: deleteMasterDataResponseSchema,
    signal: options?.signal,
  })
}
