"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { Eye, MoreHorizontal, Pencil, RotateCcw, Trash2, UserCheck } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PERMISSIONS, useAuth } from "@/features/auth"
import type { Asset } from "../types"

const AssetEditDialog = dynamic(() => import("./asset-edit-dialog").then((m) => m.AssetEditDialog))

const AssetDeleteDialog = dynamic(() =>
  import("./asset-delete-dialog").then((m) => m.AssetDeleteDialog),
)

const AssetAssignDialog = dynamic(() =>
  import("./asset-assign-dialog").then((m) => m.AssetAssignDialog),
)

const AssetReturnDialog = dynamic(() =>
  import("./asset-return-dialog").then((m) => m.AssetReturnDialog),
)

type ActiveActionDialog = "edit" | "assign" | "return" | "delete" | null

export interface AssetRowActionsProps {
  asset: Asset
}

export function AssetRowActions({ asset }: AssetRowActionsProps) {
  const t = useTranslations("assets.rowActions")
  const { hasPermission } = useAuth()
  const [activeDialog, setActiveDialog] = React.useState<ActiveActionDialog>(null)

  const canUpdate = hasPermission(PERMISSIONS.assetsUpdate)
  const canDelete = hasPermission(PERMISSIONS.assetsDelete)
  const canAssign = asset.status === "available" && hasPermission(PERMISSIONS.assetsAssign)
  const canReturn = asset.status === "assigned" && hasPermission(PERMISSIONS.assetsReturn)

  if (!canUpdate && !canDelete && !canAssign && !canReturn) {
    return null
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("aria", { name: asset.name })}
              data-testid={`asset-row-actions-${asset.id}`}
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem render={<Link href={`/assets/${asset.id}`} />}>
            <Eye className="size-4" aria-hidden="true" />
            <span>{t("viewDetail")}</span>
          </DropdownMenuItem>

          {canUpdate && (
            <DropdownMenuItem onClick={() => setActiveDialog("edit")}>
              <Pencil className="size-4" aria-hidden="true" />
              <span>{t("edit")}</span>
            </DropdownMenuItem>
          )}

          {canAssign && (
            <DropdownMenuItem onClick={() => setActiveDialog("assign")}>
              <UserCheck className="size-4" aria-hidden="true" />
              <span>{t("assign")}</span>
            </DropdownMenuItem>
          )}

          {canReturn && (
            <DropdownMenuItem onClick={() => setActiveDialog("return")}>
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>{t("return")}</span>
            </DropdownMenuItem>
          )}

          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setActiveDialog("delete")}>
                <Trash2 className="size-4" aria-hidden="true" />
                <span>{t("delete")}</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {activeDialog === "edit" && canUpdate && (
        <AssetEditDialog
          asset={asset}
          trigger={null}
          open={true}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null)
          }}
          onRequestAssign={canAssign ? () => setActiveDialog("assign") : undefined}
          onRequestReturn={canReturn ? () => setActiveDialog("return") : undefined}
        />
      )}

      {activeDialog === "assign" && canAssign && (
        <AssetAssignDialog
          asset={asset}
          trigger={null}
          open={true}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null)
          }}
        />
      )}

      {activeDialog === "return" && canReturn && (
        <AssetReturnDialog
          asset={asset}
          trigger={null}
          open={true}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null)
          }}
        />
      )}

      {activeDialog === "delete" && canDelete && (
        <AssetDeleteDialog
          asset={asset}
          trigger={null}
          open={true}
          onOpenChange={(open) => {
            if (!open) setActiveDialog(null)
          }}
        />
      )}
    </>
  )
}
