import { describe, expect, it } from "vitest"
import {
  departmentFormSchema,
  laravelDepartmentListSchema,
  positionFormSchema,
  projectFormSchema,
} from "./master-data.schema"

describe("master-data schemas", () => {
  it("validates standardized pagination meta and rejects numeric IDs", () => {
    const parsed = laravelDepartmentListSchema.safeParse({
      data: [{ id: "1", name: "Engineering", code: "ENG" }],
      meta: { page: 2, pageSize: 20, total: 72, totalPages: 4 },
    })
    expect(parsed.success).toBe(true)

    const empty = laravelDepartmentListSchema.safeParse({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    })
    expect(empty.success).toBe(true)

    const numericId = laravelDepartmentListSchema.safeParse({
      data: [{ id: 1, name: "Engineering", code: "ENG" }],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    })
    expect(numericId.success).toBe(false)
  })

  it("validates and uppercases department code", () => {
    const parsed = departmentFormSchema.safeParse({ name: "  Data Analytics ", code: " data " })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toEqual({ name: "Data Analytics", code: "DATA" })
    }

    expect(departmentFormSchema.safeParse({ name: "", code: "DATA" }).success).toBe(false)
    expect(departmentFormSchema.safeParse({ name: "Data", code: "X".repeat(21) }).success).toBe(
      false,
    )
  })

  it("validates position departmentId and level range 1..4", () => {
    const parsed = positionFormSchema.safeParse({
      departmentId: "3",
      title: "  Analytics Engineer ",
      level: "2",
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toEqual({
        departmentId: "3",
        title: "Analytics Engineer",
        level: 2,
      })
    }

    expect(
      positionFormSchema.safeParse({ departmentId: "3", title: "Staff", level: 5 }).success,
    ).toBe(false)
    expect(
      positionFormSchema.safeParse({ departmentId: "abc", title: "Staff", level: 1 }).success,
    ).toBe(false)
  })

  it("validates project form schema including status and calendar startDate", () => {
    const parsed = projectFormSchema.safeParse({
      projectCode: " prj-3001 ",
      name: "  HRIS Revamp ",
      departmentId: 1,
      status: "active",
      startDate: "2026-05-15",
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toEqual({
        projectCode: "PRJ-3001",
        name: "HRIS Revamp",
        departmentId: "1",
        status: "active",
        startDate: "2026-05-15",
      })
    }

    expect(
      projectFormSchema.safeParse({
        projectCode: "PRJ-3001",
        name: "Bad Date",
        departmentId: "1",
        status: "planning",
        startDate: "2026-02-31",
      }).success,
    ).toBe(false)
  })
})
