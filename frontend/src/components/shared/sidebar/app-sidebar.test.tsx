import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { AuthProvider, ROLE_NAMES } from "@/features/auth"
import * as approvalCountsHook from "@/features/approvals/hooks/use-approval-counts"
import * as notificationsHook from "@/features/notifications/hooks/use-notifications"
import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "./app-sidebar"
import { NavUser } from "./nav-user"
import { createTestUser } from "@/test/auth-test-utils"
import { TestIntlProvider } from "@/test/i18n-test-utils"

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}))

function renderSidebar(user: ReturnType<typeof createTestUser>) {
  const queryClient = new QueryClient()
  return renderToStaticMarkup(
    <TestIntlProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider user={user}>
          <SidebarProvider defaultOpen={true}>
            <AppSidebar />
          </SidebarProvider>
        </AuthProvider>
      </QueryClientProvider>
    </TestIntlProvider>,
  )
}

describe("AppSidebar & NavUser real user + RBAC menu (EMPTRACK-191)", () => {
  it("menghapus hardcode 'Empy' / 'empy@example.com' / 'ET' dan menampilkan user aktif asli", () => {
    const html = renderSidebar(createTestUser(ROLE_NAMES.HrStaff))

    expect(html).not.toContain("Empy")
    expect(html).not.toContain("empy@example.com")
    expect(html).not.toContain(">ET<")
    expect(html).toContain("Rina Wulandari")
    expect(html).toContain("hr@emptrack.test")
    expect(html).toContain("HR Staff")
    expect(html).toContain(">RW<")
  })

  it("menampilkan navigasi self-only 'Data Saya' & 'Aset Saya' untuk role Employee", () => {
    const employee = createTestUser(ROLE_NAMES.Employee, { employeeId: "42" })
    const html = renderSidebar(employee)

    expect(html).toContain("Dina Sari")
    expect(html).toContain("employee@emptrack.test")
    expect(html).toContain("Employee")
    expect(html).toContain(">DS<")
    expect(html).toContain("Portal Karyawan")
    expect(html).toContain("Dashboard")
    expect(html).toContain("Data Saya")
    expect(html).toContain('href="/employees/42"')
    expect(html).toContain("Aset Saya")
    expect(html).toContain('href="/assets"')
    expect(html).not.toContain(">Karyawan<")
    expect(html).not.toContain(">Aset<")
  })

  it("menampilkan menu direktori penuh untuk non-Employee roles", () => {
    for (const role of [
      ROLE_NAMES.SuperAdmin,
      ROLE_NAMES.HrStaff,
      ROLE_NAMES.InventoryStaff,
      ROLE_NAMES.Manager,
    ]) {
      const html = renderSidebar(createTestUser(role))
      expect(html).toContain("Dashboard")
      expect(html).toContain(">Karyawan<")
      expect(html).toContain('href="/employees"')
      expect(html).toContain(">Aset<")
      expect(html).toContain('href="/assets"')
      expect(html).toContain(role)
      expect(html).not.toContain("Data Saya")
      expect(html).not.toContain("Aset Saya")
    }
  })

  it("menyembunyikan menu yang permission view-nya tidak dimiliki user", () => {
    const restrictedUser = createTestUser(ROLE_NAMES.Employee, {
      roles: ["CustomViewer"],
      permissions: ["dashboard.view"],
    })
    const html = renderSidebar(restrictedUser)

    expect(html).toContain("Dashboard")
    expect(html).not.toContain("Karyawan")
    expect(html).not.toContain("Aset")
    expect(html).not.toContain("Persetujuan")
    expect(html).not.toContain("Data Saya")
    expect(html).not.toContain("Aset Saya")
  })

  it("menampilkan menu Approvals dengan badge counter pendingMyApproval dan submenu Approval Chains khusus approvals.manage", () => {
    vi.spyOn(approvalCountsHook, "useApprovalCounts").mockReturnValue({
      data: { pendingMyApproval: 5, myRequestsPending: 1, allPending: 12 },
    } as unknown as ReturnType<typeof approvalCountsHook.useApprovalCounts>)

    const hrHtml = renderSidebar(createTestUser(ROLE_NAMES.HrStaff))
    expect(hrHtml).toContain("Persetujuan")
    expect(hrHtml).toContain('href="/approvals"')
    expect(hrHtml).toContain('data-testid="sidebar-badge-approvals"')
    expect(hrHtml).toContain(">5<")
    // Approval Chains sub-menu appears when collapsible is open; verify gated presence via Manager/Employee negative check too
    const managerHtml = renderSidebar(createTestUser(ROLE_NAMES.Manager))
    expect(managerHtml).toContain("Persetujuan")
    expect(managerHtml).toContain('data-testid="sidebar-badge-approvals"')
    expect(managerHtml).toContain(">5<")
    expect(managerHtml).not.toContain("Rantai Persetujuan")

    const employeeHtml = renderSidebar(createTestUser(ROLE_NAMES.Employee))
    expect(employeeHtml).toContain("Persetujuan")
    expect(employeeHtml).not.toContain('data-testid="sidebar-badge-approvals"')
    expect(employeeHtml).not.toContain("Rantai Persetujuan")
  })

  it("menampilkan grup navigasi Master Data & Admin sesuai permission tiap role (EMPTRACK-197)", () => {
    const superAdminHtml = renderSidebar(createTestUser(ROLE_NAMES.SuperAdmin))
    expect(superAdminHtml).toContain("Master Data")
    expect(superAdminHtml).toContain('href="/departments"')
    expect(superAdminHtml).toContain('href="/positions"')
    expect(superAdminHtml).toContain('href="/projects"')
    expect(superAdminHtml).toContain("Admin")
    expect(superAdminHtml).toContain('href="/users"')

    const hrHtml = renderSidebar(createTestUser(ROLE_NAMES.HrStaff))
    expect(hrHtml).toContain("Master Data")
    expect(hrHtml).toContain('href="/departments"')
    expect(hrHtml).toContain('href="/positions"')
    expect(hrHtml).toContain('href="/projects"')
    expect(hrHtml).not.toContain('href="/users"')
    expect(hrHtml).not.toContain(">Admin<")

    const inventoryHtml = renderSidebar(createTestUser(ROLE_NAMES.InventoryStaff))
    expect(inventoryHtml).toContain("Master Data")
    expect(inventoryHtml).toContain('href="/departments"')
    expect(inventoryHtml).toContain('href="/projects"')
    expect(inventoryHtml).not.toContain('href="/positions"')
    expect(inventoryHtml).not.toContain('href="/users"')

    const employeeHtml = renderSidebar(createTestUser(ROLE_NAMES.Employee))
    expect(employeeHtml).not.toContain("Master Data")
    expect(employeeHtml).not.toContain('href="/departments"')
    expect(employeeHtml).not.toContain('href="/positions"')
    expect(employeeHtml).not.toContain('href="/projects"')
    expect(employeeHtml).not.toContain('href="/users"')
    expect(employeeHtml).not.toContain(">Admin<")
  })

  it("NavUser menampilkan role badge dan inisial dari props user", () => {
    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <TestIntlProvider>
        <QueryClientProvider client={queryClient}>
          <SidebarProvider defaultOpen={true}>
            <NavUser
              user={{
                name: "Bagus Pratama",
                email: "inventory@emptrack.test",
                roles: [ROLE_NAMES.InventoryStaff],
              }}
            />
          </SidebarProvider>
        </QueryClientProvider>
      </TestIntlProvider>,
    )

    expect(html).toContain('data-testid="nav-user-initials"')
    expect(html).toContain(">BP<")
    expect(html).toContain('data-testid="nav-user-role-badge"')
    expect(html).toContain("Inventory Staff")
    expect(html).toContain("inventory@emptrack.test")
    expect(html).not.toContain(">ET<")
  })

  it("NavUser menampilkan badge unread notifications saat ada notifikasi belum dibaca (EMPTRACK-199)", () => {
    vi.spyOn(notificationsHook, "useUnreadNotificationsCount").mockReturnValue({
      data: 4,
    } as unknown as ReturnType<typeof notificationsHook.useUnreadNotificationsCount>)

    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <TestIntlProvider>
        <QueryClientProvider client={queryClient}>
          <SidebarProvider defaultOpen={true}>
            <NavUser
              user={{
                name: "Bagus Pratama",
                email: "inventory@emptrack.test",
                roles: [ROLE_NAMES.InventoryStaff],
              }}
            />
          </SidebarProvider>
        </QueryClientProvider>
      </TestIntlProvider>,
    )

    expect(html).toContain('data-testid="nav-user-notifications-badge"')
    expect(html).toContain(">4<")
  })
})
