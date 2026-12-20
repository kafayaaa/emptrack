import { describe, expect, it } from "vitest"
import { ROLE_NAMES } from "@/features/auth/lib/rbac"
import { userCreateSchema, userRoleUpdateSchema, userUpdateSchema } from "./user.schema"

describe("user management schemas", () => {
  it("validates strong password, role, email normalization, and optional employeeId on create", () => {
    const parsed = userCreateSchema.safeParse({
      name: "  Siti Rahma  ",
      email: "  Siti@EmpTrack.Test ",
      password: "StrongPassword1!",
      role: ROLE_NAMES.HrStaff,
      isActive: true,
      employeeId: "",
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.name).toBe("Siti Rahma")
      expect(parsed.data.email).toBe("siti@emptrack.test")
      expect(parsed.data.employeeId).toBeNull()
    }

    expect(
      userCreateSchema.safeParse({
        name: "Weak",
        email: "weak@emptrack.test",
        password: "lowercaseonly",
        role: ROLE_NAMES.Employee,
      }).success,
    ).toBe(false)
  })

  it("distinguishes explicit null employeeId vs omitted on update", () => {
    const unlinked = userUpdateSchema.safeParse({ employeeId: null })
    expect(unlinked.success).toBe(true)
    if (unlinked.success) {
      expect(unlinked.data.employeeId).toBeNull()
    }

    const nameOnly = userUpdateSchema.safeParse({ name: "Updated Name" })
    expect(nameOnly.success).toBe(true)
    if (nameOnly.success) {
      expect(nameOnly.data.employeeId).toBeUndefined()
    }
  })

  it("validates allowed RBAC role names", () => {
    expect(userRoleUpdateSchema.safeParse({ role: ROLE_NAMES.SuperAdmin }).success).toBe(true)
    expect(userRoleUpdateSchema.safeParse({ role: "HackerRole" }).success).toBe(false)
  })
})
