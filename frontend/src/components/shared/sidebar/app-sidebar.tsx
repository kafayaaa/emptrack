"use client"

import * as React from "react"
import Link from "next/link"
import {
  BookUser,
  Box,
  Briefcase,
  Building2,
  ClipboardCheck,
  FolderKanban,
  Home,
  TerminalIcon,
  UserCog,
} from "lucide-react"

import { NavMain } from "@/components/shared/sidebar/nav-main"
import { NavUser } from "@/components/shared/sidebar/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useApprovalCounts } from "@/features/approvals/hooks/use-approval-counts"
import { PERMISSIONS, useAuth } from "@/features/auth"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()
  const canViewApprovals = hasPermission(PERMISSIONS.approvalsView)
  const canApproveApprovals = hasPermission(PERMISSIONS.approvalsApprove)
  const canManageApprovals = hasPermission(PERMISSIONS.approvalsManage)
  const canViewDepartments = hasPermission(PERMISSIONS.departmentsView)
  const canViewPositions = hasPermission(PERMISSIONS.positionsView)
  const canViewProjects = hasPermission(PERMISSIONS.projectsView)
  const canViewUsers = hasPermission(PERMISSIONS.usersView)

  const { data: approvalCounts } = useApprovalCounts({
    enabled: canViewApprovals,
  })

  const navMain = React.useMemo(() => {
    const items: {
      title: string
      url: string
      icon: React.ReactNode
      badge?: number
      items?: { title: string; url: string }[]
    }[] = []

    if (hasPermission(PERMISSIONS.dashboardView)) {
      items.push({
        title: "Dashboard",
        url: "/dashboard",
        icon: <Home />,
      })
    }

    if (hasPermission(PERMISSIONS.employeesView)) {
      items.push({
        title: isEmployeeSelfScoped ? "Data Saya" : "Employees",
        url:
          isEmployeeSelfScoped && user.employeeId ? `/employees/${user.employeeId}` : "/employees",
        icon: <BookUser />,
      })
    }

    if (hasPermission(PERMISSIONS.assetsView)) {
      items.push({
        title: isEmployeeSelfScoped ? "Aset Saya" : "Assets",
        url: "/assets",
        icon: <Box />,
      })
    }

    if (canViewApprovals) {
      items.push({
        title: "Approvals",
        url: "/approvals",
        icon: <ClipboardCheck />,
        badge: canApproveApprovals ? (approvalCounts?.pendingMyApproval ?? 0) : undefined,
        ...(canManageApprovals
          ? {
              items: [
                { title: "Inbox", url: "/approvals" },
                { title: "Approval Chains", url: "/approvals/chains" },
              ],
            }
          : {}),
      })
    }

    return items
  }, [
    approvalCounts?.pendingMyApproval,
    canApproveApprovals,
    canManageApprovals,
    canViewApprovals,
    hasPermission,
    isEmployeeSelfScoped,
    user.employeeId,
  ])

  const navMasterData = React.useMemo(() => {
    const items: { title: string; url: string; icon: React.ReactNode }[] = []

    if (canViewDepartments) {
      items.push({
        title: "Departments",
        url: "/departments",
        icon: <Building2 />,
      })
    }

    if (canViewPositions) {
      items.push({
        title: "Positions",
        url: "/positions",
        icon: <Briefcase />,
      })
    }

    if (canViewProjects) {
      items.push({
        title: "Projects",
        url: "/projects",
        icon: <FolderKanban />,
      })
    }

    return items
  }, [canViewDepartments, canViewPositions, canViewProjects])

  const navAdmin = React.useMemo(() => {
    if (!canViewUsers) {
      return []
    }
    return [
      {
        title: "Users",
        url: "/users",
        icon: <UserCog />,
      },
    ]
  }, [canViewUsers])

  return (
    <Sidebar variant="inset" collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <TerminalIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">EmpTrack</span>
                <span className="truncate text-xs">
                  {isEmployeeSelfScoped ? "Portal Karyawan" : "Manage your employees"}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain label="Platform" items={navMain} />
        <NavMain label="Master Data" items={navMasterData} />
        <NavMain label="Admin" items={navAdmin} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
