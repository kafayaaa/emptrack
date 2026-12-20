import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { AssetEditDialog } from "./asset-edit-dialog"
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { AssetForm } from "./asset-form"
import type { Asset } from "../types"

const mockUseUpdateAsset = vi.fn()
const mockMutateAsync = vi.fn()
const mockSetIsOpen = vi.fn()

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

vi.mock("../hooks/use-update-asset", () => ({
  useUpdateAsset: (...args: unknown[]) => mockUseUpdateAsset(...args),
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

vi.mock("@/features/employees/hooks/use-employees", () => ({
  useEmployees: () => ({
    data: { data: [] },
    isLoading: false,
  }),
}))

describe("AssetEditDialog component (EMPTRACK-91)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseUpdateAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })
  })
  const dummyAsset: Asset = {
    id: "ast-99",
    assetTag: "AST-00099",
    name: "Dell UltraSharp 32 4K",
    category: "Monitor",
    model: "U3223QE",
    serialNumber: "SN-DEL-32",
    status: "available",
    purchaseDate: "2024-02-15",
    purchaseCost: 11500000,
    assignedToId: null,
  }

  it("renders default trigger button with edit aria-label", () => {
    const html = renderWithIntl(<AssetEditDialog asset={dummyAsset} />)

    expect(html).toContain('data-slot="dialog-trigger"')
    expect(html).toContain('aria-label="Edit Aset Dell UltraSharp 32 4K"')
    expect(html).toContain('data-testid="open-edit-asset-dialog-button-ast-99"')
  })

  it("renders custom trigger element when provided", () => {
    const html = renderWithIntl(
      <AssetEditDialog
        asset={dummyAsset}
        trigger={
          <button type="button" className="custom-edit-trigger">
            Perbarui Spesifikasi
          </button>
        }
      />,
    )

    expect(html).toContain("Perbarui Spesifikasi")
    expect(html).toContain("custom-edit-trigger")
  })

  it("renders dialog header and prefilled AssetForm correctly", () => {
    const html = renderWithIntl(
      <Dialog>
        <DialogHeader>
          <DialogTitle>Edit Data Aset</DialogTitle>
          <DialogDescription>
            Perbarui informasi spesifikasi untuk {dummyAsset.name} ({dummyAsset.assetTag}).
          </DialogDescription>
        </DialogHeader>
        <AssetForm initialData={dummyAsset} onSubmit={vi.fn()} onCancel={vi.fn()} />
      </Dialog>,
    )

    expect(html).toContain("Edit Data Aset")
    expect(html).toContain("Dell UltraSharp 32 4K")
    expect(html).toContain("AST-00099")
    expect(html).toContain('value="Dell UltraSharp 32 4K"')
    expect(html).toContain('value="U3223QE"')
    expect(html).toContain('value="SN-DEL-32"')
    expect(html).toContain("Simpan Perubahan")
  })

  it("keeps dialog open and rethrows error when mutateAsync rejects, and blocks close while isPending", async () => {
    const serverError = new Error("422 Validation failed")
    mockMutateAsync.mockRejectedValueOnce(serverError)

    let capturedOnSubmit: ((values: unknown) => Promise<void>) | undefined

    const dialogEl = AssetEditDialog({ asset: dummyAsset })
    const findFormOnSubmit = (node: unknown): void => {
      if (!React.isValidElement(node)) return
      if (node.type === AssetForm) {
        capturedOnSubmit = (node.props as { onSubmit?: (values: unknown) => Promise<void> })
          .onSubmit
        return
      }
      const children = (node.props as { children?: React.ReactNode }).children
      React.Children.forEach(children, findFormOnSubmit)
    }
    findFormOnSubmit(dialogEl)

    expect(mockUseUpdateAsset).toHaveBeenCalledWith(dummyAsset.id, {
      suppressErrorToast: true,
    })
    expect(capturedOnSubmit).toBeDefined()
    await expect(capturedOnSubmit!({})).rejects.toThrow("422 Validation failed")
    expect(mockSetIsOpen).not.toHaveBeenCalledWith(false)

    // When mutation succeeds, dialog closes after awaiting mutateAsync
    mockMutateAsync.mockResolvedValueOnce(dummyAsset)
    await capturedOnSubmit!({})
    expect(mockSetIsOpen).toHaveBeenCalledWith(false)

    // When isPending is true, attempting to close is blocked
    mockSetIsOpen.mockClear()
    mockUseUpdateAsset.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    })
    const pendingEl = AssetEditDialog({ asset: dummyAsset })
    const onOpenChange = (pendingEl.props as { onOpenChange?: (open: boolean) => void })
      .onOpenChange
    onOpenChange?.(false)
    expect(mockSetIsOpen).not.toHaveBeenCalled()
  })
})
