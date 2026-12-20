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
import { useTranslations } from "next-intl"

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
  const t = useTranslations("nav")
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
      id: string
      title: string
      url: string
      icon: React.ReactNode
      badge?: number
      items?: { title: string; url: string }[]
    }[] = []

    if (hasPermission(PERMISSIONS.dashboardView)) {
      items.push({
        id: "dashboard",
        title: t("items.dashboard"),
        url: "/dashboard",
        icon: <Home />,
      })
    }

    if (hasPermission(PERMISSIONS.employeesView)) {
      items.push({
        id: "employees",
        title: isEmployeeSelfScoped ? t("items.myData") : t("items.employees"),
        url:
          isEmployeeSelfScoped && user.employeeId ? `/employees/${user.employeeId}` : "/employees",
        icon: <BookUser />,
      })
    }

    if (hasPermission(PERMISSIONS.assetsView)) {
      items.push({
        id: "assets",
        title: isEmployeeSelfScoped ? t("items.myAssets") : t("items.assets"),
        url: "/assets",
        icon: <Box />,
      })
    }

    if (canViewApprovals) {
      items.push({
        id: "approvals",
        title: t("items.approvals"),
        url: "/approvals",
        icon: <ClipboardCheck />,
        badge: canApproveApprovals ? (approvalCounts?.pendingMyApproval ?? 0) : undefined,
        ...(canManageApprovals
          ? {
              items: [
                { title: t("items.approvalsInbox"), url: "/approvals" },
                { title: t("items.approvalChains"), url: "/approvals/chains" },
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
    t,
    user.employeeId,
  ])

  const navMasterData = React.useMemo(() => {
    const items: { id: string; title: string; url: string; icon: React.ReactNode }[] = []

    if (canViewDepartments) {
      items.push({
        id: "departments",
        title: t("items.departments"),
        url: "/departments",
        icon: <Building2 />,
      })
    }

    if (canViewPositions) {
      items.push({
        id: "positions",
        title: t("items.positions"),
        url: "/positions",
        icon: <Briefcase />,
      })
    }

    if (canViewProjects) {
      items.push({
        id: "projects",
        title: t("items.projects"),
        url: "/projects",
        icon: <FolderKanban />,
      })
    }

    return items
  }, [canViewDepartments, canViewPositions, canViewProjects, t])

  const navAdmin = React.useMemo(() => {
    if (!canViewUsers) {
      return []
    }
    return [
      {
        id: "users",
        title: t("items.users"),
        url: "/users",
        icon: <UserCog />,
      },
    ]
  }, [canViewUsers, t])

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
                  {isEmployeeSelfScoped ? t("employeePortal") : t("tagline")}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain label={t("groups.platform")} items={navMain} />
        <NavMain label={t("groups.masterData")} items={navMasterData} />
        <NavMain label={t("groups.admin")} items={navAdmin} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
