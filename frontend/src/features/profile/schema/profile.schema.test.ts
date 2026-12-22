import { describe, expect, it } from "vitest"
import {
  changePasswordSchema,
  laravelProfileUpstreamSchema,
  tokenIdParamSchema,
  updateProfileSchema,
} from "./profile.schema"

describe("profile schemas (EMPTRACK-199)", () => {
  it("validates safe profile name and rejects XSS/control chars/short strings", () => {
    expect(updateProfileSchema.safeParse({ name: "  Dina Sari  " }).data).toEqual({
      name: "Dina Sari",
    })
    expect(updateProfileSchema.safeParse({ name: "A" }).success).toBe(false)
    expect(updateProfileSchema.safeParse({ name: "<script>alert(1)</script>" }).success).toBe(false)
    expect(updateProfileSchema.safeParse({ name: "Dina\u0000Sari" }).success).toBe(false)
  })

  it("enforces password complexity, different-from-current, and confirmation match", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2@",
        newPasswordConfirmation: "NewPassword2@",
      }).success,
    ).toBe(true)

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "OldPassword1!",
        newPasswordConfirmation: "OldPassword1!",
      }).success,
    ).toBe(false)

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "weak",
        newPasswordConfirmation: "weak",
      }).success,
    ).toBe(false)

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2@",
        newPasswordConfirmation: "Mismatch2@",
      }).success,
    ).toBe(false)
  })

  it("validates numeric session token IDs only", () => {
    expect(tokenIdParamSchema.safeParse("123").success).toBe(true)
    expect(tokenIdParamSchema.safeParse("0").success).toBe(false)
    expect(tokenIdParamSchema.safeParse("abc").success).toBe(false)
    expect(tokenIdParamSchema.safeParse("../1").success).toBe(false)
  })

  it("parses laravel profile upstream payload with linked employee and assigned assets", () => {
    const parsed = laravelProfileUpstreamSchema.safeParse({
      data: {
        id: "7",
        name: "Dina Sari",
        email: "dina@emptrack.test",
        isActive: true,
        employeeId: "42",
        roles: ["Employee"],
        permissions: ["dashboard.view"],
        employee: {
          id: "42",
          employeeNumber: "EMP-00042",
          fullName: "Dina Sari",
          email: "dina@emptrack.test",
          phone: "081234567890",
          department: "Engineering",
          position: "Staff Engineer",
          project: { id: "1", projectCode: "PRJ-1", name: "Core" },
          status: "active",
          hireDate: "2024-01-10",
          isManager: false,
          manager: { id: "10", employeeNumber: "EMP-00010", fullName: "Budi" },
          assignedAssets: [
            {
              id: "99",
              assetTag: "AST-00099",
              name: "MacBook Pro",
              category: "Laptop",
              model: "M4 Pro",
              serialNumber: "SN-99",
              status: "assigned",
              assignedAt: "2026-12-01",
            },
          ],
        },
      },
      meta: {
        expiresAt: "2026-12-21T00:00:00.000Z",
        idleTimeoutMinutes: 60,
      },
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.data.employee?.assignedAssets).toHaveLength(1)
    }
  })
})
