import React from "react"
import { describe, expect, it, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import { createTestUser } from "@/test/auth-test-utils"
import * as profileHooks from "../hooks/use-profile"
import { ProfileView } from "./profile-view"
import type { ProfileResponse } from "../schema/profile.schema"

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: "dark",
    setTheme: vi.fn(),
  }),
}))

const linkedProfile: ProfileResponse = {
  user: createTestUser(ROLE_NAMES.Employee, { employeeId: "42" }),
  employee: {
    id: "42",
    employeeNumber: "EMP-00042",
    fullName: "Dina Sari",
    email: "employee@emptrack.test",
    phone: "081234567890",
    department: "Engineering",
    position: "Staff Engineer",
    project: { id: "1", projectCode: "PRJ-CORE", name: "Core Platform" },
    status: "active",
    hireDate: "2024-01-10",
    isManager: false,
    manager: { id: "10", employeeNumber: "EMP-00010", fullName: "Budi Santoso" },
    assignedAssets: [
      {
        id: "99",
        assetTag: "AST-00099",
        name: "MacBook Pro 14",
        category: "Laptop",
        model: "M4 Pro",
        serialNumber: "SN-MBP-99",
        status: "assigned",
        assignedAt: "2026-12-01",
      },
    ],
  },
}

function renderProfile(data: ProfileResponse, initialTab: "account" | "security" | "preferences") {
  const queryClient = new QueryClient()
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <AuthProvider user={data.user}>
        <ProfileView initialData={data} initialTab={initialTab} />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe("ProfileView (EMPTRACK-199)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(profileHooks, "useActiveSessions").mockReturnValue({
      data: {
        data: [
          {
            id: "12",
            name: "desktop-chrome",
            isCurrent: true,
            abilities: ["*"],
            lastUsedAt: "2026-12-20T03:00:00.000Z",
            expiresAt: "2026-12-21T03:00:00.000Z",
            createdAt: "2026-12-20T01:00:00.000Z",
          },
          {
            id: "15",
            name: "mobile-safari",
            isCurrent: false,
            abilities: ["*"],
            lastUsedAt: "2026-12-20T02:00:00.000Z",
            expiresAt: "2026-12-21T02:00:00.000Z",
            createdAt: "2026-12-20T00:30:00.000Z",
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      isFetching: false,
    } as unknown as ReturnType<typeof profileHooks.useActiveSessions>)
  })

  it("renders account tab with linked employee details, assigned assets, and hides manager link for self-scoped Employee", () => {
    const html = renderProfile(linkedProfile, "account")

    expect(html).toContain('data-testid="profile-account-form-card"')
    expect(html).toContain('data-testid="profile-linked-employee-card"')
    expect(html).toContain("Engineering")
    expect(html).toContain("Staff Engineer")
    expect(html).toContain("PRJ-CORE")
    expect(html).toContain("Budi Santoso")
    expect(html).not.toContain('href="/employees/10"')
    expect(html).toContain('data-testid="profile-assigned-assets-card"')
    expect(html).toContain("MacBook Pro 14")
    expect(html).toContain("AST-00099")
    expect(html).not.toContain("purchaseCost")
  })

  it("renders empty state when user is not linked to any employee", () => {
    const unlinked: ProfileResponse = {
      user: createTestUser(ROLE_NAMES.SuperAdmin, { employeeId: null }),
      employee: null,
    }
    const html = renderProfile(unlinked, "account")
    expect(html).toContain('data-testid="profile-no-employee"')
    expect(html).not.toContain('data-testid="profile-linked-employee-card"')
  })

  it("renders security tab with password form, active sessions, current badge, and logout-all CTA", () => {
    const html = renderProfile(linkedProfile, "security")

    expect(html).toContain('data-testid="profile-change-password-card"')
    expect(html).toContain('data-testid="btn-change-password"')
    expect(html).toContain('data-testid="profile-active-sessions-card"')
    expect(html).toContain("desktop-chrome")
    expect(html).toContain("Sesi Saat Ini")
    expect(html).toContain("mobile-safari")
    expect(html).toContain('data-testid="btn-revoke-session-15"')
    expect(html).toContain('data-testid="btn-logout-all-devices"')
  })

  it("renders preferences tab with theme and language options", () => {
    const html = renderProfile(linkedProfile, "preferences")

    expect(html).toContain('data-testid="profile-theme-preferences-card"')
    expect(html).toContain('data-testid="pref-theme-light"')
    expect(html).toContain('data-testid="pref-theme-dark"')
    expect(html).toContain('data-testid="pref-theme-system"')
    expect(html).toContain('data-testid="profile-language-preferences-card"')
    expect(html).toContain('data-testid="pref-lang-id"')
    expect(html).toContain('data-testid="pref-lang-en"')
  })
})
