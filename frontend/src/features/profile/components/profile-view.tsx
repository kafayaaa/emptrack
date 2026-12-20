"use client"

import * as React from "react"
import { Settings2, ShieldCheck, UserRound } from "lucide-react"
import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getPrimaryRoleLabel, getUserInitials } from "@/features/auth"
import { useProfile } from "../hooks/use-profile"
import type { ProfileResponse } from "../schema/profile.schema"
import { ProfileAccountTab } from "./profile-account-tab"
import { ProfilePreferencesTab } from "./profile-preferences-tab"
import { ProfileSecurityTab } from "./profile-security-tab"

export type ProfileTabKey = "account" | "security" | "preferences"

export interface ProfileViewProps {
  initialData: ProfileResponse
  initialTab?: ProfileTabKey
}

export function ProfileView({ initialData, initialTab = "account" }: ProfileViewProps) {
  const t = useTranslations("profile.tabs")
  const tCommon = useTranslations("common")
  const { data } = useProfile(initialData)
  const profile = data ?? initialData
  const { user, employee } = profile

  const [activeTab, setActiveTab] = React.useState<ProfileTabKey>(initialTab)
  const initials = getUserInitials(user.name)
  const primaryRole = getPrimaryRoleLabel(user.roles)

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6" data-testid="profile-page">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              <AvatarFallback className="text-lg font-semibold" data-testid="profile-initials">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
                {user.name}
              </h1>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary">{primaryRole}</Badge>
                <Badge variant={user.isActive ? "outline" : "destructive"}>
                  {user.isActive ? tCommon("active") : tCommon("inactive")}
                </Badge>
                {employee && (
                  <Badge variant="outline" className="font-mono text-xs">
                    {employee.employeeNumber}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === "account" || value === "security" || value === "preferences") {
            setActiveTab(value)
          }
        }}
      >
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          <TabsTrigger value="account" data-testid="tab-profile-account">
            <UserRound className="size-4" aria-hidden="true" />
            <span>{t("account")}</span>
          </TabsTrigger>
          <TabsTrigger value="security" data-testid="tab-profile-security">
            <ShieldCheck className="size-4" aria-hidden="true" />
            <span>{t("security")}</span>
          </TabsTrigger>
          <TabsTrigger value="preferences" data-testid="tab-profile-preferences">
            <Settings2 className="size-4" aria-hidden="true" />
            <span>{t("preferences")}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="account">
          <ProfileAccountTab user={user} employee={employee} />
        </TabsContent>

        <TabsContent value="security">
          <ProfileSecurityTab />
        </TabsContent>

        <TabsContent value="preferences">
          <ProfilePreferencesTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
