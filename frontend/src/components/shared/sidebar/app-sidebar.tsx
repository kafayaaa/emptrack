"use client"

import * as React from "react"
import Link from "next/link"
import { BookUser, Box, Home, TerminalIcon } from "lucide-react"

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
import { PERMISSIONS, useAuth } from "@/features/auth"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, hasPermission, isEmployeeSelfScoped } = useAuth()

  const navMain = React.useMemo(() => {
    const items: { title: string; url: string; icon: React.ReactNode }[] = []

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

    return items
  }, [hasPermission, isEmployeeSelfScoped, user.employeeId])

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
        <NavMain items={navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
