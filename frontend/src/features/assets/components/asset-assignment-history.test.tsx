import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import { AssetAssignmentHistory } from "./asset-assignment-history"
import * as historyHook from "../hooks/use-asset-history"
import type { AssetAssignment } from "../types"

const sampleEntries: AssetAssignment[] = [
  {
    id: "20",
    assetId: "101",
    employeeId: "42",
    assignedById: "3",
    assignedAt: "2026-12-10T08:30:00.000Z",
    returnedAt: null,
    employeeSnapshot: {
      id: "42",
      employeeNumber: "EMP-00042",
      fullName: "Andi Pratama Lead",
      department: "Product",
      position: "Product Manager",
      email: "andi.pm@emptrack.test",
    },
    assetSnapshot: {
      id: "101",
      assetTag: "AST-00101",
      name: "MacBook Pro 16 Upgraded",
      category: "Laptop",
      model: "Apple M4 Max",
      serialNumber: "LAP-SNAP01",
    },
    assignedBySnapshot: {
      id: "3",
      name: "Staff Satu",
      email: "staff1@emptrack.test",
    },
    notes: "Re-assigned after promotion",
    returnNotes: null,
  },
  {
    id: "19",
    assetId: "101",
    employeeId: "15",
    assignedById: null,
    assignedAt: "2025-01-15T09:00:00.000Z",
    returnedAt: "2026-12-01T10:00:00.000Z",
    employeeSnapshot: {
      id: "15",
      employeeNumber: "EMP-00015",
      fullName: "Andi Pratama",
      department: "Engineering",
      position: "Backend Developer",
      email: "andi.eng@emptrack.test",
    },
    assetSnapshot: {
      id: "101",
      assetTag: "AST-00101",
      name: "MacBook Pro 14",
      category: "Laptop",
      model: "Apple M3 Pro",
      serialNumber: "LAP-SNAP01",
    },
    assignedBySnapshot: null,
    notes: "Initial checkout note",
    returnNotes: "Returned without damage",
  },
]

describe("AssetAssignmentHistory component (EMPTRACK-194)", () => {
  const adminUser = createTestUser(ROLE_NAMES.SuperAdmin)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("merender skeleton saat sedang memuat riwayat", () => {
    vi.spyOn(historyHook, "useAssetHistory").mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof historyHook.useAssetHistory>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <AssetAssignmentHistory assetId="101" />
      </AuthProvider>,
    )
    expect(html).toContain('data-testid="asset-history-skeleton"')
  })

  it("merender error alert dan empty state dengan benar", () => {
    vi.spyOn(historyHook, "useAssetHistory").mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      error: new Error("Network failure"),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof historyHook.useAssetHistory>)

    const errorHtml = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <AssetAssignmentHistory assetId="101" />
      </AuthProvider>,
    )
    expect(errorHtml).toContain('data-testid="asset-history-error"')
    expect(errorHtml).toContain("Network failure")

    vi.spyOn(historyHook, "useAssetHistory").mockReturnValueOnce({
      data: { data: [], meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 } },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof historyHook.useAssetHistory>)

    const emptyHtml = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <AssetAssignmentHistory assetId="101" />
      </AuthProvider>,
    )
    expect(emptyHtml).toContain('data-testid="asset-history-empty"')
    expect(emptyHtml).toContain("Belum Ada Riwayat Penugasan")
  })

  it("merender timeline snapshot JSONB lengkap beserta catatan checkout, pengembalian, dan pagination", () => {
    vi.spyOn(historyHook, "useAssetHistory").mockReturnValue({
      data: {
        data: sampleEntries,
        meta: { page: 1, pageSize: 10, total: 14, totalPages: 2 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof historyHook.useAssetHistory>)

    const html = renderToStaticMarkup(
      <AuthProvider user={adminUser}>
        <AssetAssignmentHistory assetId="101" />
      </AuthProvider>,
    )

    expect(html).toContain("14 entri")
    expect(html).toContain("Aktif Digunakan")
    expect(html).toContain("Dikembalikan")
    // Immutable employee snapshots
    expect(html).toContain("Andi Pratama Lead")
    expect(html).toContain("Product Manager")
    expect(html).toContain("Andi Pratama")
    expect(html).toContain("Backend Developer")
    // Immutable asset snapshots
    expect(html).toContain("MacBook Pro 16 Upgraded")
    expect(html).toContain("Apple M4 Max")
    expect(html).toContain("MacBook Pro 14")
    expect(html).toContain("Apple M3 Pro")
    // Actor snapshot + seeded null fallback
    expect(html).toContain("Staff Satu")
    expect(html).toContain("Sistem / data awal")
    // Checkout & return notes
    expect(html).toContain("Re-assigned after promotion")
    expect(html).toContain("Initial checkout note")
    expect(html).toContain("Returned without damage")
    // Pagination
    expect(html).toContain('data-testid="asset-history-pagination"')
    expect(html).toContain("Sebelumnya")
    expect(html).toContain("Berikutnya")
  })

  it("menyembunyikan catatan internal dan tautan karyawan lain untuk user Employee self-scoped", () => {
    const selfUser = createTestUser(ROLE_NAMES.Employee, { employeeId: "42" })
    vi.spyOn(historyHook, "useAssetHistory").mockReturnValue({
      data: {
        data: sampleEntries,
        meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof historyHook.useAssetHistory>)

    const html = renderToStaticMarkup(
      <AuthProvider user={selfUser}>
        <AssetAssignmentHistory assetId="101" />
      </AuthProvider>,
    )

    expect(html).toContain('href="/employees/42"')
    expect(html).not.toContain('href="/employees/15"')
    expect(html).not.toContain("Re-assigned after promotion")
    expect(html).not.toContain("Returned without damage")
  })
})
