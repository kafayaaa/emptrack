"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { useQueryState, parseAsStringLiteral } from "nuqs"
import { ListFilter, Rows3 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

export const VIEW_MODES = ["paginated", "infinite"] as const
export type ViewMode = (typeof VIEW_MODES)[number]

export interface EmployeeViewToggleProps {
  viewMode?: ViewMode
  onViewModeChange?: (mode: ViewMode) => void
}

/**
 * Toggle between standard pagination mode and continuous infinite scroll mode.
 * Integrates with nuqs to sync with the `view` URL parameter.
 */
export function EmployeeViewToggle({
  viewMode: controlledMode,
  onViewModeChange,
}: EmployeeViewToggleProps) {
  const t = useTranslations("employees.viewMode")
  const [urlMode, setUrlMode] = useQueryState(
    "view",
    parseAsStringLiteral(VIEW_MODES).withDefault("paginated").withOptions({
      shallow: true,
      clearOnDefault: true,
      history: "push",
    }),
  )

  const mode = controlledMode ?? urlMode

  const handleSelect = React.useCallback(
    (nextMode: ViewMode) => {
      if (onViewModeChange) {
        onViewModeChange(nextMode)
      } else {
        void setUrlMode(nextMode)
      }
    },
    [onViewModeChange, setUrlMode],
  )

  return (
    <div
      role="group"
      aria-label={t("aria")}
      className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-1 text-muted-foreground shadow-xs"
    >
      <Button
        type="button"
        size="xs"
        variant={mode === "paginated" ? "default" : "ghost"}
        aria-pressed={mode === "paginated"}
        onClick={() => handleSelect("paginated")}
        className={cn(
          "gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 motion-reduce:transition-none",
          mode === "paginated" ? "shadow-xs" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <ListFilter className="size-3.5" aria-hidden="true" />
        <span>{t("paginated")}</span>
      </Button>

      <Button
        type="button"
        size="xs"
        variant={mode === "infinite" ? "default" : "ghost"}
        aria-pressed={mode === "infinite"}
        onClick={() => handleSelect("infinite")}
        className={cn(
          "gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 motion-reduce:transition-none",
          mode === "infinite" ? "shadow-xs" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Rows3 className="size-3.5" aria-hidden="true" />
        <span>{t("infinite")}</span>
      </Button>
    </div>
  )
}
