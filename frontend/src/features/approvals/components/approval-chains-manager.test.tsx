import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import * as hooksModule from "../hooks"
import { ApprovalChainsManager } from "./approval-chains-manager"

describe("ApprovalChainsManager (EMPTRACK-196)", () => {
  it("merender daftar langkah terurut dengan tombol reorder, toggle aktif, edit, dan hapus", () => {
    vi.spyOn(hooksModule, "useApprovalChains").mockReturnValue({
      data: {
        data: [
          {
            id: "1",
            name: "Manager Approval",
            requestType: "asset_assignment",
            stepOrder: 1,
            requiredRole: "Manager",
            requiredPositionLevel: 2,
            isActive: true,
          },
          {
            id: "2",
            name: "Inventory Fulfillment",
            requestType: "asset_assignment",
            stepOrder: 2,
            requiredRole: "Inventory Staff",
            requiredPositionLevel: null,
            isActive: false,
          },
        ],
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof hooksModule.useApprovalChains>)

    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <ApprovalChainsManager />
      </QueryClientProvider>,
    )

    expect(html).toContain('data-testid="approval-chains-manager"')
    expect(html).toContain("Manager Approval")
    expect(html).toContain("Inventory Fulfillment")
    expect(html).toContain("Aktif")
    expect(html).toContain("Nonaktif")
    expect(html).toContain('data-testid="chain-move-up-1"')
    expect(html).toContain('data-testid="chain-move-down-1"')
    expect(html).toContain('data-testid="chain-edit-1"')
    expect(html).toContain('data-testid="chain-delete-1"')
  })
})
