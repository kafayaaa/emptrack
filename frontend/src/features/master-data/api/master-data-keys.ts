import type {
  DepartmentListInputQuery,
  PositionListInputQuery,
  ProjectListInputQuery,
} from "../schema/master-data.schema"

export const masterDataKeys = {
  all: ["master-data"] as const,
  departments: {
    all: ["master-data", "departments"] as const,
    lists: () => ["master-data", "departments", "list"] as const,
    list: (params?: DepartmentListInputQuery) =>
      ["master-data", "departments", "list", params] as const,
    detail: (id: string) => ["master-data", "departments", "detail", id] as const,
  },
  positions: {
    all: ["master-data", "positions"] as const,
    lists: () => ["master-data", "positions", "list"] as const,
    list: (params?: PositionListInputQuery) =>
      ["master-data", "positions", "list", params] as const,
    detail: (id: string) => ["master-data", "positions", "detail", id] as const,
  },
  projects: {
    all: ["master-data", "projects"] as const,
    lists: () => ["master-data", "projects", "list"] as const,
    list: (params?: ProjectListInputQuery) => ["master-data", "projects", "list", params] as const,
    detail: (id: string) => ["master-data", "projects", "detail", id] as const,
  },
} as const
