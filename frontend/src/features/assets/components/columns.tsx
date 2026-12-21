"use client"

import Link from "next/link"
import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DataTableColumnHeader,
  type ColumnSortable,
  type dataTableFeatures,
} from "@/components/shared/data-table"
import { useFormatters } from "@/i18n"
import { formatCurrency as formatCurrencyBase } from "@/lib/format"
import { usePrefetchEmployee } from "@/features/employees/hooks"
import { usePrefetchAsset } from "../hooks"
import type { Asset } from "../types"
import { AssetStatusBadge } from "./asset-status-badge"
import { AssetRowActions } from "./asset-row-actions"

export const ASSET_COLUMN_LABELS: Record<string, string> = {
  select: "Select",
  assetTag: "Asset Tag",
  name: "Asset Name",
  category: "Category",
  model: "Model / Spec",
  status: "Status",
  assignedTo: "Assigned To",
  purchaseCost: "Purchase Cost",
  purchaseDate: "Purchase Date",
  actions: "Actions",
}

export function getAssetColumnLabel(columnId: string): string {
  return ASSET_COLUMN_LABELS[columnId] ?? columnId
}

export function useAssetColumnLabel() {
  const t = useTranslations("assets.columns")
  return (columnId: string): string => {
    if (
      columnId === "select" ||
      columnId === "assetTag" ||
      columnId === "name" ||
      columnId === "category" ||
      columnId === "model" ||
      columnId === "status" ||
      columnId === "assignedTo" ||
      columnId === "purchaseCost" ||
      columnId === "purchaseDate" ||
      columnId === "actions"
    ) {
      return t(columnId)
    }
    return ASSET_COLUMN_LABELS[columnId] ?? columnId
  }
}

export const formatCurrency = formatCurrencyBase

function AssetColumnHeader({
  column,
  columnKey,
}: {
  column: ColumnSortable
  columnKey:
    | "assetTag"
    | "name"
    | "category"
    | "model"
    | "status"
    | "assignedTo"
    | "purchaseCost"
    | "purchaseDate"
}) {
  const t = useTranslations("assets.columns")
  return <DataTableColumnHeader column={column} title={t(columnKey)} />
}

function AssetSelectAllCheckbox({
  checked,
  indeterminate,
  onCheckedChange,
}: {
  checked: boolean
  indeterminate: boolean
  onCheckedChange: (value: boolean) => void
}) {
  const tCommon = useTranslations("common")
  return (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={checked}
        indeterminate={indeterminate}
        onCheckedChange={(value) => onCheckedChange(!!value)}
        aria-label={tCommon("selectAllPageRows")}
        data-testid="select-all-checkbox"
      />
    </div>
  )
}

function AssetRowCheckbox({
  id,
  name,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string
  name: string
  checked: boolean
  disabled: boolean
  onCheckedChange: (value: boolean) => void
}) {
  const t = useTranslations("assets.mobile")
  return (
    <div className="flex items-center justify-center">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(!!value)}
        aria-label={t("selectAria", { name })}
        data-testid={`select-row-checkbox-${id}`}
      />
    </div>
  )
}

function AssetCostCell({ amount }: { amount?: number }) {
  const { formatCurrency: fmtCurrency } = useFormatters()
  return <span className="font-mono text-xs text-muted-foreground">{fmtCurrency(amount)}</span>
}

function AssetPurchaseDateCell({ purchaseDate }: { purchaseDate: string }) {
  const { formatDate } = useFormatters()
  return (
    <time dateTime={purchaseDate} className="text-xs text-muted-foreground">
      {formatDate(purchaseDate)}
    </time>
  )
}

export function AssetNameCell({ asset }: { asset: Asset }) {
  const { prefetchAsset } = usePrefetchAsset()

  return (
    <div className="flex flex-col gap-0.5">
      <Link
        href={`/assets/${asset.id}`}
        onMouseEnter={() => prefetchAsset(asset.id)}
        onFocus={() => prefetchAsset(asset.id)}
        className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
      >
        {asset.name}
      </Link>
      <span className="font-mono text-xs text-muted-foreground">{asset.serialNumber}</span>
    </div>
  )
}

export function AssetAssignedToCell({
  asset,
  canLinkEmployee = true,
}: {
  asset: Asset
  canLinkEmployee?: boolean
}) {
  const t = useTranslations("assets")
  const { prefetchEmployee } = usePrefetchEmployee()
  const assigned = asset.assignedTo
  const assignedId = asset.assignedToId

  if (!assigned && !assignedId) {
    return <span className="text-xs text-muted-foreground italic">{t("unassigned")}</span>
  }

  const initials = assigned?.fullName
    ? assigned.fullName
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "EM"

  return (
    <div className="flex items-center gap-2">
      <Avatar size="sm" className="size-6 text-[10px]">
        <AvatarFallback className="bg-primary/10 font-medium text-primary">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="flex flex-col gap-0.5 text-xs">
        {assignedId && canLinkEmployee ? (
          <Link
            href={`/employees/${assignedId}`}
            onMouseEnter={() => prefetchEmployee(assignedId)}
            onFocus={() => prefetchEmployee(assignedId)}
            className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
            data-testid={`asset-assigned-employee-${asset.id}`}
          >
            {assigned?.fullName ?? t("viewEmployee")}
          </Link>
        ) : (
          <span className="font-medium text-foreground">
            {assigned?.fullName ?? t("viewEmployee")}
          </span>
        )}
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {assigned?.employeeNumber && <span className="font-mono">{assigned.employeeNumber}</span>}
          {assigned?.department && (
            <>
              <span>•</span>
              <span>{assigned.department}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const columnHelper = createColumnHelper<typeof dataTableFeatures, Asset>()

export interface GetAssetColumnsOptions {
  canSelect?: boolean
  showCost?: boolean
  showActions?: boolean
  canLinkEmployee?: (employeeId: string) => boolean
}

export function getAssetColumns({
  canSelect = true,
  showCost = true,
  showActions = false,
  canLinkEmployee,
}: GetAssetColumnsOptions = {}) {
  const selectColumn = columnHelper.display({
    id: "select",
    header: ({ table }) => (
      <AssetSelectAllCheckbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      />
    ),
    cell: ({ row }) => (
      <AssetRowCheckbox
        id={row.original.id}
        name={row.original.name}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  })

  const costColumn = columnHelper.accessor("purchaseCost", {
    header: ({ column }) => <AssetColumnHeader column={column} columnKey="purchaseCost" />,
    cell: (info) => <AssetCostCell amount={info.getValue()} />,
    enableSorting: true,
  })

  const baseColumns = [
    columnHelper.accessor("assetTag", {
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="assetTag" />,
      cell: (info) => (
        <span className="font-mono text-xs font-semibold text-foreground">{info.getValue()}</span>
      ),
      enableSorting: true,
    }),
    columnHelper.accessor("name", {
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="name" />,
      cell: (info) => <AssetNameCell asset={info.row.original} />,
      enableSorting: true,
    }),
    columnHelper.accessor("category", {
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="category" />,
      cell: (info) => (
        <Badge variant="outline" className="font-normal">
          {info.getValue()}
        </Badge>
      ),
      enableSorting: true,
    }),
    columnHelper.accessor("model", {
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="model" />,
      cell: (info) => <span className="truncate text-xs">{info.getValue()}</span>,
      enableSorting: true,
    }),
    columnHelper.accessor("status", {
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="status" />,
      cell: (info) => <AssetStatusBadge status={info.getValue()} />,
      enableSorting: true,
    }),
    columnHelper.display({
      id: "assignedTo",
      header: ({ column }) => <AssetColumnHeader column={column} columnKey="assignedTo" />,
      cell: ({ row }) => {
        const assignedId = row.original.assignedToId
        const allowLink =
          assignedId && canLinkEmployee ? canLinkEmployee(assignedId) : Boolean(assignedId)
        return <AssetAssignedToCell asset={row.original} canLinkEmployee={allowLink} />
      },
      enableSorting: false,
    }),
  ]

  const purchaseDateColumn = columnHelper.accessor("purchaseDate", {
    header: ({ column }) => <AssetColumnHeader column={column} columnKey="purchaseDate" />,
    cell: (info) => <AssetPurchaseDateCell purchaseDate={info.getValue()} />,
    enableSorting: true,
  })

  const actionsColumn = columnHelper.display({
    id: "actions",
    header: () => <span className="sr-only">{ASSET_COLUMN_LABELS.actions}</span>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <AssetRowActions asset={row.original} />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  })

  return columnHelper.columns([
    ...(canSelect ? [selectColumn] : []),
    ...baseColumns,
    ...(showCost ? [costColumn] : []),
    purchaseDateColumn,
    ...(showActions ? [actionsColumn] : []),
  ])
}

export const assetColumns = getAssetColumns({ canSelect: true, showCost: true })
