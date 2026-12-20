import React from "react"
import { describe, it, expect } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AssetStatusBadge } from "./asset-status-badge"

describe("AssetStatusBadge (EMPTRACK-87)", () => {
  it("renders Available status with correct label", () => {
    expect(renderWithIntl(<AssetStatusBadge status="available" />)).toContain("Tersedia")
    expect(renderWithIntl(<AssetStatusBadge status="available" />, "en")).toContain("Available")
  })

  it("renders Assigned status with correct label", () => {
    expect(renderWithIntl(<AssetStatusBadge status="assigned" />)).toContain("Ditugaskan")
    expect(renderWithIntl(<AssetStatusBadge status="assigned" />, "en")).toContain("Assigned")
  })

  it("renders Maintenance status with correct label", () => {
    expect(renderWithIntl(<AssetStatusBadge status="maintenance" />)).toContain("Perawatan")
    expect(renderWithIntl(<AssetStatusBadge status="maintenance" />, "en")).toContain("Maintenance")
  })

  it("renders Retired status with correct label", () => {
    expect(renderWithIntl(<AssetStatusBadge status="retired" />)).toContain("Afkir")
    expect(renderWithIntl(<AssetStatusBadge status="retired" />, "en")).toContain("Retired")
  })

  it("renders fallback label for unknown status", () => {
    const html = renderWithIntl(<AssetStatusBadge status="disposed" />)
    expect(html).toContain("disposed")
  })
})
