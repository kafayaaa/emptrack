import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/shared/sidebar/app-sidebar"
import { LanguageSwitcher } from "@/components/shared/language-switcher"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { Separator } from "@/components/ui/separator"
import BreadcrumbNav from "@/components/shared/breadcrumb/breadcrumb-nav"
import { AuthProvider } from "@/features/auth"
import { getCurrentUserServer } from "@/features/auth/api/auth.server"
import { buildLoginUrl } from "@/lib/auth-cookie"
import { ServerAuthError } from "@/lib/auth-server"

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
}

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  let user
  try {
    user = await getCurrentUserServer()
  } catch (error) {
    if (error instanceof ServerAuthError) {
      redirect(buildLoginUrl({ reason: error.reason }))
    }
    throw error
  }

  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false"

  return (
    <AuthProvider user={user}>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar />
        <SidebarInset id="main-content">
          <header className="flex h-16 shrink-0 items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 data-vertical:h-4 data-vertical:self-auto"
              />
              <BreadcrumbNav />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher showToast className="h-8 gap-1.5 px-2.5 text-xs font-medium" />
              <ThemeToggle />
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </AuthProvider>
  )
}
