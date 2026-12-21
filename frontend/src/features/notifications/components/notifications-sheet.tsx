"use client"

import * as React from "react"
import Link from "next/link"
import { Bell, ArrowRight } from "lucide-react"
import { useTranslations } from "next-intl"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { NotificationsPanel } from "./notifications-panel"

export interface NotificationsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NotificationsSheet({ open, onOpenChange }: NotificationsSheetProps) {
  const t = useTranslations("notifications")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader className="border-b border-border/60 pb-4">
          <SheetTitle className="flex items-center gap-2">
            <Bell className="size-4 text-primary" aria-hidden="true" />
            {t("title")}
          </SheetTitle>
          <SheetDescription>{t("sheetDesc")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {open ? <NotificationsPanel compact onNavigate={() => onOpenChange(false)} /> : null}
        </div>
        <SheetFooter className="border-t border-border/60 pt-4">
          <Link
            href="/notifications"
            onClick={() => onOpenChange(false)}
            className={cn(buttonVariants({ variant: "outline" }), "w-full gap-2")}
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
