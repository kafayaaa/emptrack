import React from "react"
import { describe, expect, it, vi } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { EmployeeViewToggle } from "./employee-view-toggle"

vi.mock("nuqs", () => ({
  useQueryState: vi.fn(() => ["paginated", vi.fn()]),
  parseAsStringLiteral: vi.fn(() => ({
    withDefault: vi.fn().mockReturnThis(),
    withOptions: vi.fn().mockReturnThis(),
  })),
}))

describe("EmployeeViewToggle", () => {
  it("renders both pagination and infinite scroll buttons with aria-pressed", () => {
    const html = renderWithIntl(<EmployeeViewToggle viewMode="paginated" />)
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
  })

  it("sets aria-pressed correctly when infinite mode is active", () => {
    const onViewModeChange = vi.fn()
    const html = renderWithIntl(
      <EmployeeViewToggle viewMode="infinite" onViewModeChange={onViewModeChange} />,
    )
    const pressedMatches = html.match(/aria-pressed="true"/g) ?? []
    expect(pressedMatches).toHaveLength(1)
  })
})
