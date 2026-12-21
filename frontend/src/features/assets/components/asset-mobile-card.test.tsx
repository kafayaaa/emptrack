import React from "react"
import { describe, it, expect } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AssetMobileCard } from "./asset-mobile-card"
import type { Asset } from "../types"

describe("AssetMobileCard (EMPTRACK-87)", () => {
  const mockAsset: Asset = {
    id: "ast-1",
    assetTag: "AST-00001",
    name: "MacBook Pro 16",
    category: "Laptop",
    model: "M3 Max, 36GB RAM",
    serialNumber: "SN123456",
    status: "available",
    purchaseDate: "2024-03-01",
    purchaseCost: 35000000,
    assignedToId: null,
    assignedTo: null,
  }

  it("renders asset basic information correctly", () => {
    const html = renderWithIntl(<AssetMobileCard asset={mockAsset} />)

    expect(html).toContain("MacBook Pro 16")
    expect(html).toContain("AST-00001")
    expect(html).toContain("Laptop")
    expect(html).toContain("M3 Max, 36GB RAM")
    expect(html).toContain("Tersedia")
    expect(html).toContain("Belum Ditugaskan")
  })

  it("renders assigned employee name when assignedTo is present", () => {
    const assignedAsset: Asset = {
      ...mockAsset,
      status: "assigned",
      assignedToId: "emp-1",
      assignedTo: {
        id: "emp-1",
        employeeNumber: "EMP-00001",
        fullName: "Ahmad Dahlan",
        department: "IT",
        email: "ahmad@emptrack.test",
      },
    }

    const html = renderWithIntl(<AssetMobileCard asset={assignedAsset} />)
    expect(html).toContain("Ahmad Dahlan")
    expect(html).toContain("Ditugaskan")
  })

  it("creates selected mobile card element with data-selected attribute", () => {
    const html = renderWithIntl(
      <AssetMobileCard asset={mockAsset} isSelected={true} onSelectChange={() => {}} />,
    )
    expect(html).toContain('data-selected="true"')
  })

  it("displays purchaseCost when showCost is enabled and hides it when disabled", () => {
    const withCostHtml = renderWithIntl(<AssetMobileCard asset={mockAsset} showCost={true} />)
    expect(withCostHtml).toContain('data-testid="asset-mobile-cost-ast-1"')

    const withoutCostHtml = renderWithIntl(<AssetMobileCard asset={mockAsset} showCost={false} />)
    expect(withoutCostHtml).not.toContain('data-testid="asset-mobile-cost-ast-1"')
  })
})
