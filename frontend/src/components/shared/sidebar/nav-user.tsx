"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { ChevronsUpDownIcon, BellIcon, Globe, LogOutIcon, Sun, Moon, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { getPrimaryRoleLabel, getUserInitials, logoutSession } from "@/features/auth"
import { NotificationsSheet, useUnreadNotificationsCount } from "@/features/notifications"
import { LOCALE_OPTIONS, isLocale, useAppLocale } from "@/i18n"

export interface NavUserProps {
  user: {
    name: string
    email: string
    avatar?: string | null
    roles?: readonly string[]
  }
}

export function NavUser({ user }: NavUserProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { isMobile } = useSidebar()
  const { theme, setTheme } = useTheme()
  const { locale, setLocale } = useAppLocale()
  const t = useTranslations("nav.userMenu")
  const tTheme = useTranslations("common.theme")
  const tLang = useTranslations("common.language")
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const { data: unreadCount = 0 } = useUnreadNotificationsCount()
  const unreadLabel = unreadCount > 99 ? "99+" : String(unreadCount)

  const initials = getUserInitials(user.name)
  const primaryRole = getPrimaryRoleLabel(user.roles)
  const roleBadges = user.roles && user.roles.length > 0 ? user.roles : [primaryRole]

  async function handleLogout() {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await logoutSession()
      // Batalkan query yang masih berjalan & bersihkan seluruh cache sebelum keluar sesi.
      await queryClient.cancelQueries()
      queryClient.clear()
      toast.success(t("logoutSuccess"))
      router.replace("/login")
      router.refresh()
    } catch {
      toast.error(t("logoutError"))
    } finally {
      setIsLoggingOut(false)
    }
  }

  async function handleLocaleChange(value: string) {
    if (!isLocale(value)) return
    try {
      await setLocale(value)
      toast.success(value === "id" ? tLang("savedId") : tLang("savedEn"))
    } catch {
      toast.error(tLang("saveFailed"))
    }
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="h-auto min-h-12 py-2 aria-expanded:bg-muted"
                />
              }
            >
              <Avatar aria-label={t("avatarAlt", { name: user.name })}>
                {user.avatar ? (
                  <AvatarImage src={user.avatar} alt={t("avatarAlt", { name: user.name })} />
                ) : null}
                <AvatarFallback data-testid="nav-user-initials">{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                <Badge
                  variant="secondary"
                  data-testid="nav-user-role-badge"
                  className="mt-1 w-fit px-1.5 py-0 text-[10px] leading-4 font-medium"
                >
                  {primaryRole}
                </Badge>
              </div>
              {unreadCount > 0 && (
                <Badge
                  variant="default"
                  data-testid="nav-user-notifications-badge"
                  aria-label={t("unreadAria", { count: unreadCount })}
                  className="shrink-0 px-1.5 py-0 text-[10px] leading-4"
                >
                  {unreadLabel}
                </Badge>
              )}
              <ChevronsUpDownIcon className="ml-auto size-4 shrink-0" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-start gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar aria-label={t("avatarAlt", { name: user.name })}>
                      {user.avatar ? (
                        <AvatarImage src={user.avatar} alt={t("avatarAlt", { name: user.name })} />
                      ) : null}
                      <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{user.name}</span>
                      <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {roleBadges.map((role) => (
                          <Badge
                            key={role}
                            variant="secondary"
                            className="w-fit px-1.5 py-0 text-[10px] leading-4 font-medium"
                          >
                            {role}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  render={<Link href="/profile" />}
                  data-testid="nav-user-profile-link"
                >
                  <UserRound />
                  {t("profile")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setNotificationsOpen(true)}
                  data-testid="nav-user-notifications-trigger"
                >
                  <BellIcon />
                  <span className="flex-1">{t("notifications")}</span>
                  {unreadCount > 0 && (
                    <Badge variant="default" className="ml-auto px-1.5 py-0 text-[10px] leading-4">
                      {unreadLabel}
                    </Badge>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Sun className="scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
                    <Moon className="absolute scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
                    <span className="ml-2">{t("theme")}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
                      <DropdownMenuRadioItem value="light">{tTheme("light")}</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="dark">{tTheme("dark")}</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="system">
                        {tTheme("system")}
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger data-testid="nav-user-language-trigger">
                    <Globe />
                    <span className="ml-2">{t("language")}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuRadioGroup
                      value={locale}
                      onValueChange={(value) => void handleLocaleChange(value)}
                    >
                      {LOCALE_OPTIONS.map((option) => (
                        <DropdownMenuRadioItem
                          key={option.value}
                          value={option.value}
                          data-testid={`nav-user-language-${option.value}`}
                        >
                          {option.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={isLoggingOut} onClick={handleLogout}>
                <LogOutIcon />
                {isLoggingOut ? t("loggingOut") : t("logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <NotificationsSheet open={notificationsOpen} onOpenChange={setNotificationsOpen} />
    </>
  )
}
