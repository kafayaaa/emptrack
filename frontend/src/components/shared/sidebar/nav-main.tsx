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
import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname } from "next/navigation"

export function NavMain({
  label,
  items,
}: {
  label?: string
  items: {
    id?: string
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
  const tCommon = useTranslations("common")
  const tNav = useTranslations("nav")
  if (items.length === 0) {
    return null
  }
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label ?? tNav("groups.platform")}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const isCurrentActive =
            pathname === item.url || (item.url !== "/" && pathname.startsWith(`${item.url}/`))
          const showBadge = typeof item.badge === "number" && item.badge > 0
          const badgeLabel = showBadge ? (item.badge! > 99 ? "99+" : String(item.badge)) : null
          const stableKey = item.id ?? item.title.toLowerCase().replace(/\s+/g, "-")

          if (!item.items?.length) {
            return (
              <SidebarMenuItem key={stableKey}>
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
                    data-testid={`sidebar-badge-${stableKey}`}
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
              key={stableKey}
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
                  data-testid={`sidebar-badge-${stableKey}`}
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
                    <span className="sr-only">{tCommon("toggle")}</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items?.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.url}>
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
