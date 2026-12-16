import { describe, it, expect } from "vitest"
import { loginCredentialsSchema, laravelLoginUpstreamSchema } from "./auth.schema"
import { buildAuthCookieOptions, sanitizeRedirectPath } from "@/lib/auth-cookie"

describe("Auth Schemas & Helpers (EMPTRACK-179)", () => {
  it("memvalidasi dan menormalisasi kredensial login", () => {
    const parsed = loginCredentialsSchema.parse({
      email: "  admin@emptrack.test  ",
      password: "password123",
    })

    expect(parsed.email).toBe("admin@emptrack.test")
    expect(loginCredentialsSchema.safeParse({ email: "invalid", password: "" }).success).toBe(false)
  })

  it("mengubah id numerik upstream Laravel menjadi string pada authUserSchema", () => {
    const parsed = laravelLoginUpstreamSchema.parse({
      data: {
        token: "tok-1",
        tokenType: "Bearer",
        user: {
          id: 7,
          name: "User",
          email: "user@emptrack.test",
          isActive: true,
          employeeId: 99,
          roles: ["Employee"],
          permissions: ["dashboard.view"],
        },
      },
    })

    expect(parsed.data.user.id).toBe("7")
    expect(parsed.data.user.employeeId).toBe("99")
  })

  it("mengonfigurasi opsi cookie HttpOnly dan mencegah open redirect", () => {
    const options = buildAuthCookieOptions()
    expect(options.httpOnly).toBe(true)
    expect(options.sameSite).toBe("lax")
    expect(options.path).toBe("/")

    expect(sanitizeRedirectPath("/employees")).toBe("/employees")
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard")
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard")
    expect(sanitizeRedirectPath(null)).toBe("/dashboard")
  })
})
