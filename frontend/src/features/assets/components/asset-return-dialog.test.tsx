import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { AssetReturnDialog, AssetReturnForm } from "./asset-return-dialog"
import type { Asset } from "../types"

const mockUseReturnAsset = vi.fn()
const mockMutateAsync = vi.fn()
const mockSetIsOpen = vi.fn()
let mockAuthOverride: { hasPermission: (permission: string) => boolean } | null = null

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

vi.mock("@/features/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/auth")>()
  return {
    ...actual,
    useAuth: () => mockAuthOverride ?? actual.useAuth(),
  }
})

vi.mock("../hooks/use-return-asset", () => ({
  useReturnAsset: (...args: unknown[]) => mockUseReturnAsset(...args),
}))

vi.mock("@/hooks/use-controllable-state", () => ({
  useControllableState: () => [true, mockSetIsOpen],
}))

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>()
  return {
    ...actual,
    useCallback: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  }
})

describe("AssetReturnDialog & AssetReturnForm (EMPTRACK-194)", () => {
  const assignedAsset: Asset = {
    id: "ast-22",
    assetTag: "AST-00022",
    name: "MacBook Pro 16",
    category: "Laptop",
    model: "M3 Max",
    serialNumber: "SN-MBP-22",
    status: "assigned",
    purchaseDate: "2024-06-01",
    purchaseCost: 42000000,
    assignedToId: "42",
    assignedAt: "2025-02-10",
    assignedTo: {
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Dewi Kartika",
      department: "Engineering",
      email: "dewi@emptrack.test",
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthOverride = null
    mockUseReturnAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })
  })

  it.each([ROLE_NAMES.HrStaff, ROLE_NAMES.Manager, ROLE_NAMES.Employee])(
    "tidak merender trigger maupun dialog untuk role tanpa permission assets.return (%s)",
    (role) => {
      const user = createTestUser(role)
      const html = renderWithIntl(
        <AuthProvider user={user}>
          <AssetReturnDialog asset={assignedAsset} />
        </AuthProvider>,
      )
      expect(html).toBe("")
    },
  )

  it.each([ROLE_NAMES.InventoryStaff, ROLE_NAMES.SuperAdmin])(
    "merender trigger Kembalikan Aset untuk role dengan permission assets.return (%s)",
    (role) => {
      const user = createTestUser(role)
      const html = renderWithIntl(
        <AuthProvider user={user}>
          <AssetReturnDialog asset={assignedAsset} />
        </AuthProvider>,
      )
      expect(html).toContain('data-testid="asset-return-button"')
      expect(html).toContain("Kembalikan Aset")
    },
  )

  it("merender ringkasan aset, pemegang saat ini, dan input catatan pengembalian", () => {
    const html = renderWithIntl(<AssetReturnForm asset={assignedAsset} onSubmit={vi.fn()} />)

    expect(html).toContain("MacBook Pro 16")
    expect(html).toContain("AST-00022")
    expect(html).toContain("Dewi Kartika")
    expect(html).toContain("EMP-00042")
    expect(html).toContain("Engineering")
    expect(html).toContain('data-testid="return-notes-input"')
    expect(html).toContain("Konfirmasi Pengembalian")
  })

  it("menjaga dialog tetap terbuka saat error, menutup saat sukses, dan memblokir close saat isPending", async () => {
    mockAuthOverride = {
      hasPermission: (p: string) => p === "assets.return",
    }

    const tree = AssetReturnDialog({ asset: assignedAsset })
    expect(tree).not.toBeNull()

    let capturedOnSubmit: ((values: unknown) => Promise<void>) | undefined
    const walk = (node: unknown): void => {
      if (!React.isValidElement(node)) return
      if (node.type === AssetReturnForm) {
        capturedOnSubmit = (node.props as { onSubmit?: (values: unknown) => Promise<void> })
          .onSubmit
        return
      }
      React.Children.forEach((node.props as { children?: React.ReactNode }).children, walk)
    }
    walk(tree)

    expect(mockUseReturnAsset).toHaveBeenCalledWith(assignedAsset.id, {
      suppressErrorToast: true,
    })

    mockMutateAsync.mockRejectedValueOnce(new Error("422 Not assigned"))
    await expect(capturedOnSubmit!({ notes: "rusak ringan" })).rejects.toThrow("422 Not assigned")
    expect(mockSetIsOpen).not.toHaveBeenCalledWith(false)

    mockMutateAsync.mockResolvedValueOnce({ ...assignedAsset, status: "available" })
    await capturedOnSubmit!({ notes: "kondisi baik" })
    expect(mockSetIsOpen).toHaveBeenCalledWith(false)

    mockSetIsOpen.mockClear()
    mockUseReturnAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    })
    const pendingTree = AssetReturnDialog({ asset: assignedAsset })
    const onOpenChange = (pendingTree?.props as { onOpenChange?: (open: boolean) => void })
      ?.onOpenChange
    onOpenChange?.(false)
    expect(mockSetIsOpen).not.toHaveBeenCalled()
  })
})
