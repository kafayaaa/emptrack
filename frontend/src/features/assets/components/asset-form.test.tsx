import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AssetForm } from "./asset-form"
import type { Asset } from "../types"

const mockUseEmployees = vi.fn()

vi.mock("@/features/employees/hooks/use-employees", () => ({
  useEmployees: (...args: unknown[]) => mockUseEmployees(...args),
}))

describe("AssetForm component (EMPTRACK-91 / EMPTRACK-194)", () => {
  const dummyAsset: Asset = {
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
    notes: "Laptop developer prima",
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders all form fields and does NOT eagerly fetch employees on mount", () => {
    const handleSubmit = vi.fn()
    const html = renderToStaticMarkup(<AssetForm onSubmit={handleSubmit} />)

    expect(mockUseEmployees).not.toHaveBeenCalled()

    // Sections
    expect(html).toContain("Identitas &amp; Spesifikasi Aset")
    expect(html).toContain("Status &amp; Penugasan Karyawan")
    expect(html).toContain("Data Pengadaan &amp; Catatan")

    // Labels
    expect(html).toContain("Nama Aset")
    expect(html).toContain("Kategori Aset")
    expect(html).toContain("Model / Spesifikasi")
    expect(html).toContain("Nomor Seri (Serial Number)")
    expect(html).toContain("Status Operasional")
    expect(html).toContain("Penugasan Karyawan")
    expect(html).toContain("Tanggal Pembelian")
    expect(html).toContain("Biaya Pembelian (IDR)")
    expect(html).toContain("Catatan Tambahan (Opsional)")

    // Button label & transactional guidance
    expect(html).toContain("Tambah Aset")
    expect(html).toContain("Tugaskan Aset Ini")
  })

  it("pre-fills form inputs and renders Assign CTA in Edit mode when status is available", () => {
    const html = renderToStaticMarkup(
      <AssetForm initialData={dummyAsset} onSubmit={vi.fn()} onRequestAssign={vi.fn()} />,
    )

    expect(mockUseEmployees).not.toHaveBeenCalled()
    expect(html).toContain('value="MacBook Pro 16"')
    expect(html).toContain('value="M3 Max, 36GB RAM"')
    expect(html).toContain('value="SN123456"')
    expect(html).toContain('value="2024-03-01"')
    expect(html).toContain('value="35000000"')
    expect(html).toContain("Laptop developer prima")
    expect(html).toContain("Simpan Perubahan")
    expect(html).toContain('data-testid="asset-form-assign-cta"')
    expect(html).toContain("Tugaskan Aset")
  })

  it("shows holder summary and Return CTA in Edit mode when status is assigned without fetching employees", () => {
    const assignedAsset: Asset = {
      ...dummyAsset,
      status: "assigned",
      assignedToId: "42",
      assignedTo: {
        id: "42",
        employeeNumber: "EMP-00042",
        fullName: "Dewi Kartika",
        department: "Engineering",
        email: "dewi@emptrack.test",
      },
    }

    const html = renderToStaticMarkup(
      <AssetForm initialData={assignedAsset} onSubmit={vi.fn()} onRequestReturn={vi.fn()} />,
    )

    expect(mockUseEmployees).not.toHaveBeenCalled()
    expect(html).toContain("Dewi Kartika")
    expect(html).toContain("EMP-00042")
    expect(html).toContain('data-testid="asset-form-return-cta"')
    expect(html).toContain("Kembalikan Aset")
  })

  it("renders Cancel button when onCancel callback is provided", () => {
    const handleCancel = vi.fn()
    const html = renderToStaticMarkup(<AssetForm onSubmit={vi.fn()} onCancel={handleCancel} />)

    expect(html).toContain("Batal")
  })

  it("indicates submitting state with aria-busy and disabled controls", () => {
    const html = renderToStaticMarkup(<AssetForm onSubmit={vi.fn()} isSubmitting={true} />)

    expect(html).toContain('aria-busy="true"')
    expect(html).toContain("Menyimpan...")
  })
})
