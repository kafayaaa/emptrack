import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import AssetsPage, { generateMetadata } from "./page"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import * as authServerModule from "@/features/auth/api/auth.server"
import { createTestUser } from "@/test/auth-test-utils"
import { withIntl } from "@/test/i18n-test-utils"

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

vi.mock("@/features/auth/api/auth.server", () => ({
  getCurrentUserServer: vi.fn(),
}))

vi.mock("@/features/assets", () => ({
  AssetViewContainer: () => <div data-testid="asset-view-container">AssetViewContainer</div>,
  AssetCreateDialog: () => <button type="button">Tambah Aset</button>,
}))

vi.mock("@/features/assets/components/asset-create-dialog", () => ({
  AssetCreateDialog: () => <button type="button">Tambah Aset</button>,
}))

describe("AssetsPage heading structure & RBAC (EMPTRACK-59 & EMPTRACK-191)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("merender dokumen dengan elemen h1, deskripsi, dan tombol tambah aset untuk Inventory Staff", async () => {
    const user = createTestUser(ROLE_NAMES.InventoryStaff)
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

    const pageJsx = await AssetsPage()
    const html = renderToStaticMarkup(withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>))

    expect(html).toContain("<h1")
    expect(html).toContain("Aset</h1>")
    expect(html).toContain(
      "Kelola katalog perangkat keras perusahaan dan pantau status penugasannya.",
    )
    expect(html).toContain("Tambah Aset")
  })

  it("menyembunyikan tombol tambah aset untuk HR Staff dan Manager", async () => {
    for (const role of [ROLE_NAMES.HrStaff, ROLE_NAMES.Manager]) {
      const user = createTestUser(role)
      vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

      const pageJsx = await AssetsPage()
      const html = renderToStaticMarkup(
        withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>),
      )

      expect(html).toContain("Aset</h1>")
      expect(html).not.toContain("Tambah Aset")
    }
  })

  it("menampilkan tampilan self-only 'Aset Saya' tanpa tombol tambah aset untuk Employee", async () => {
    const user = createTestUser(ROLE_NAMES.Employee)
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(user)

    const pageJsx = await AssetsPage()
    const html = renderToStaticMarkup(withIntl(<AuthProvider user={user}>{pageJsx}</AuthProvider>))

    expect(html).toContain("Aset Saya</h1>")
    expect(html).not.toContain("Tambah Aset")
  })

  it("memiliki metadata title yang sesuai", async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe("Aset")
  })
})
