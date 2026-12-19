import { describe, it, expect, vi } from "vitest"
import { metadata } from "./layout"

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}))

describe("DashboardLayout metadata (EMPTRACK-189)", () => {
  it("menetapkan robots noindex, nofollow, dan nocache pada seluruh route dashboard", () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    })
  })
})
