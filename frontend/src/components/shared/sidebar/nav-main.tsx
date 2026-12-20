"use client"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

export function NavMain({
  label = "Platform",
  items,
}: {
  label?: string
  items: {
    title: string
    url: string
    icon: React.ReactNode
    badge?: number
    isActive?: boolean
    items?: {
      title: string
      url: string
    }[]
  }[]
}) {
  const pathname = usePathname()
  if (items.length === 0) {
    return null
  }
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const isCurrentActive =
            pathname === item.url || (item.url !== "/" && pathname.startsWith(`${item.url}/`))
          const showBadge = typeof item.badge === "number" && item.badge > 0
          const badgeLabel = showBadge ? (item.badge! > 99 ? "99+" : String(item.badge)) : null

          if (!item.items?.length) {
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isCurrentActive}
                  render={<Link href={item.url} />}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </SidebarMenuButton>
                {badgeLabel && (
                  <SidebarMenuBadge
                    data-testid={`sidebar-badge-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                    className="bg-primary text-primary-foreground"
                  >
                    {badgeLabel}
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            )
          }

          const hasActiveChild = item.items.some((sub) => pathname === sub.url)

          return (
            <Collapsible
              key={item.title}
              defaultOpen={hasActiveChild || item.isActive}
              render={<SidebarMenuItem />}
            >
              <SidebarMenuButton
                tooltip={item.title}
                isActive={isCurrentActive}
                render={<Link href={item.url} />}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
              {badgeLabel && (
                <SidebarMenuBadge
                  data-testid={`sidebar-badge-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                  className="right-7 bg-primary text-primary-foreground"
                >
                  {badgeLabel}
                </SidebarMenuBadge>
              )}
              {item.items?.length ? (
                <>
                  <CollapsibleTrigger
                    render={<SidebarMenuAction className="aria-expanded:rotate-90" />}
                  >
                    <ChevronRightIcon />
                    <span className="sr-only">Toggle</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items?.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton
                            isActive={pathname === subItem.url}
                            render={<Link href={subItem.url} />}
                          >
                            <span>{subItem.title}</span>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </>
              ) : null}
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
