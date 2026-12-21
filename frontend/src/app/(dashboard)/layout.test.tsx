import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import DashboardLayout, { metadata } from "./layout"
import * as authServerModule from "@/features/auth/api/auth.server"
import { ROLE_NAMES } from "@/features/auth"
import { ServerAuthError, ServerUpstreamError } from "@/lib/auth-server"
import { createTestUser } from "@/test/auth-test-utils"
import { withIntl } from "@/test/i18n-test-utils"

const mockRedirect = vi.fn()
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mockRedirect(url)
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
  }),
}))

vi.mock("@/features/auth/api/auth.server", () => ({
  getCurrentUserServer: vi.fn(),
}))

vi.mock("@/components/shared/sidebar/app-sidebar", () => ({
  AppSidebar: () => <aside data-testid="mock-app-sidebar">Sidebar</aside>,
}))

vi.mock("@/components/shared/breadcrumb/breadcrumb-nav", () => ({
  default: () => <nav data-testid="mock-breadcrumb">Breadcrumb</nav>,
}))

vi.mock("@/components/shared/language-switcher", () => ({
  LanguageSwitcher: () => <button type="button">ID</button>,
}))

vi.mock("@/components/shared/theme-toggle", () => ({
  ThemeToggle: () => <button type="button">Theme</button>,
}))

vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-sidebar-provider">{children}</div>
  ),
  SidebarInset: ({ children, id }: { children: React.ReactNode; id?: string }) => (
    <main id={id}>{children}</main>
  ),
  SidebarTrigger: () => <button type="button">Toggle</button>,
}))

describe("DashboardLayout metadata & auth guard (EMPTRACK-189 & EMPTRACK-191)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("menetapkan robots noindex, nofollow, dan nocache pada seluruh route dashboard", () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    })
  })

  it("memuat user aktif via getCurrentUserServer dan membungkus children dengan AuthProvider", async () => {
    vi.mocked(authServerModule.getCurrentUserServer).mockResolvedValue(
      createTestUser(ROLE_NAMES.SuperAdmin),
    )

    const jsx = await DashboardLayout({
      children: <div data-testid="child-content">Hello</div>,
    })
    const html = renderToStaticMarkup(withIntl(jsx))

    expect(authServerModule.getCurrentUserServer).toHaveBeenCalledTimes(1)
    expect(html).toContain('data-testid="mock-app-sidebar"')
    expect(html).toContain('data-testid="child-content"')
  })

  it("mengarahkan ke /login?reason=... saat getCurrentUserServer melempar ServerAuthError", async () => {
    vi.mocked(authServerModule.getCurrentUserServer).mockRejectedValue(
      new ServerAuthError("expired", "Unauthenticated."),
    )

    await expect(
      DashboardLayout({
        children: <div>Protected</div>,
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/login?reason=expired")
    expect(mockRedirect).toHaveBeenCalledWith("/login?reason=expired")
  })

  it("melempar error ke boundary ketika backend mengalami outage/timeout", async () => {
    vi.mocked(authServerModule.getCurrentUserServer).mockRejectedValue(
      new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons."),
    )

    await expect(
      DashboardLayout({
        children: <div>Protected</div>,
      }),
    ).rejects.toMatchObject({
      name: "ServerUpstreamError",
      status: 504,
    })
  })
})
