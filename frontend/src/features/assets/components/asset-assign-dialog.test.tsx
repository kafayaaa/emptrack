import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { AssetAssignDialog, AssetAssignForm } from "./asset-assign-dialog"
import type { Asset } from "../types"

const mockUseAssignAsset = vi.fn()
const mockMutateAsync = vi.fn()
const mockSetIsOpen = vi.fn()
const mockUseEmployees = vi.fn()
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

vi.mock("../hooks/use-assign-asset", () => ({
  useAssignAsset: (...args: unknown[]) => mockUseAssignAsset(...args),
}))

vi.mock("@/features/employees/hooks/use-employees", () => ({
  useEmployees: (...args: unknown[]) => mockUseEmployees(...args),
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

describe("AssetAssignDialog & AssetAssignForm (EMPTRACK-194)", () => {
  const dummyAsset: Asset = {
    id: "ast-10",
    assetTag: "AST-00010",
    name: "ThinkPad X1 Carbon",
    category: "Laptop",
    model: "Gen 12",
    serialNumber: "SN-TP-10",
    status: "available",
    purchaseDate: "2025-01-10",
    purchaseCost: 26000000,
    assignedToId: null,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthOverride = null
    mockUseAssignAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })
    mockUseEmployees.mockReturnValue({
      data: {
        data: [
          {
            id: "250",
            employeeNumber: "EMP-00250",
            fullName: "Zulfa Ramadhani",
            department: "Engineering",
            position: "Staff Engineer",
            email: "zulfa@emptrack.test",
            status: "active",
            hireDate: "2024-01-01",
            phone: "08123",
            isManager: false,
            managerId: null,
            projectId: "1",
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1542, totalPages: 78 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })
  })

  it.each([ROLE_NAMES.HrStaff, ROLE_NAMES.Manager, ROLE_NAMES.Employee])(
    "tidak merender trigger maupun dialog untuk role tanpa permission assets.assign (%s)",
    (role) => {
      const user = createTestUser(role)
      const html = renderWithIntl(
        <AuthProvider user={user}>
          <AssetAssignDialog asset={dummyAsset} />
        </AuthProvider>,
      )
      expect(html).toBe("")
    },
  )

  it.each([ROLE_NAMES.InventoryStaff, ROLE_NAMES.SuperAdmin])(
    "merender trigger Tugaskan Aset Ini untuk role dengan permission assets.assign (%s)",
    (role) => {
      const user = createTestUser(role)
      const html = renderWithIntl(
        <AuthProvider user={user}>
          <AssetAssignDialog asset={dummyAsset} />
        </AuthProvider>,
      )
      expect(html).toContain('data-testid="asset-assign-button"')
      expect(html).toContain("Tugaskan Aset Ini")
    },
  )

  it("merender combobox karyawan aktif server-side, hint total > 100, dan menunda fetch saat closed", () => {
    const html = renderWithIntl(<AssetAssignForm enabled={true} onSubmit={vi.fn()} />)

    expect(mockUseEmployees).toHaveBeenCalledWith(
      { page: 1, pageSize: 20, status: "active" },
      { enabled: true },
    )
    expect(html).toContain('role="combobox"')
    expect(html).toContain('role="listbox"')
    expect(html).toContain('role="option"')
    expect(html).toContain("Zulfa Ramadhani")
    expect(html).toContain("EMP-00250")
    expect(html).toContain("1.542")
    expect(html).toContain('data-testid="assign-notes-input"')

    mockUseEmployees.mockClear()
    renderWithIntl(<AssetAssignForm enabled={false} onSubmit={vi.fn()} />)
    expect(mockUseEmployees).toHaveBeenCalledWith(
      { page: 1, pageSize: 20, status: "active" },
      { enabled: false },
    )
  })

  it("menjaga dialog tetap terbuka saat error, menutup saat sukses, dan memblokir close saat isPending", async () => {
    mockAuthOverride = {
      hasPermission: (p: string) => p === "assets.assign",
    }

    // Render via React element tree to inspect callbacks directly
    const tree = AssetAssignDialog({ asset: dummyAsset })
    expect(tree).not.toBeNull()

    let capturedOnSubmit: ((values: unknown) => Promise<void>) | undefined
    const walk = (node: unknown): void => {
      if (!React.isValidElement(node)) return
      if (node.type === AssetAssignForm) {
        capturedOnSubmit = (node.props as { onSubmit?: (values: unknown) => Promise<void> })
          .onSubmit
        return
      }
      React.Children.forEach((node.props as { children?: React.ReactNode }).children, walk)
    }
    walk(tree)

    expect(mockUseAssignAsset).toHaveBeenCalledWith(dummyAsset.id, {
      suppressErrorToast: true,
    })
    expect(capturedOnSubmit).toBeDefined()

    mockMutateAsync.mockRejectedValueOnce(new Error("422 Asset unavailable"))
    await expect(capturedOnSubmit!({ employeeId: "250", notes: "test" })).rejects.toThrow(
      "422 Asset unavailable",
    )
    expect(mockSetIsOpen).not.toHaveBeenCalledWith(false)

    mockMutateAsync.mockResolvedValueOnce({ ...dummyAsset, status: "assigned" })
    await capturedOnSubmit!({ employeeId: "250", notes: "test" })
    expect(mockSetIsOpen).toHaveBeenCalledWith(false)

    mockSetIsOpen.mockClear()
    mockUseAssignAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    })
    const pendingTree = AssetAssignDialog({ asset: dummyAsset })
    const onOpenChange = (pendingTree?.props as { onOpenChange?: (open: boolean) => void })
      ?.onOpenChange
    onOpenChange?.(false)
    expect(mockSetIsOpen).not.toHaveBeenCalled()
  })
})
