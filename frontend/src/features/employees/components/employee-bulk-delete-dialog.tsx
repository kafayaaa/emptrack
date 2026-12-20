"use client"

import * as React from "react"
import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useBulkDeleteEmployees } from "../hooks/use-bulk-delete-employees"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface EmployeeBulkDeleteDialogProps {
  employeeIds: string[]
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
  className?: string
}

export function EmployeeBulkDeleteDialog({
  employeeIds,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  onSuccess,
  className,
}: EmployeeBulkDeleteDialogProps) {
  const t = useTranslations("employees.bulk")
  const tCommon = useTranslations("common")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending, progress, resetProgress } = useBulkDeleteEmployees({
    onSuccess: () => {
      onSuccess?.()
    },
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending) return
      setIsOpen(nextOpen)
      if (!nextOpen) {
        resetProgress()
      }
    },
    [isPending, resetProgress, setIsOpen],
  )

  const handleConfirmDelete = React.useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (isPending || employeeIds.length === 0) return

      try {
        await mutateAsync(employeeIds)
        setIsOpen(false)
        resetProgress()
      } catch {
        // Error ditangani via toast oleh useBulkDeleteEmployees
      }
    },
    [employeeIds, isPending, mutateAsync, resetProgress, setIsOpen],
  )

  const count = employeeIds.length

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <AlertDialogTrigger
          render={
            trigger ? (
              (trigger as React.ReactElement)
            ) : (
              <Button
                variant="destructive"
                size="sm"
                className="gap-1.5"
                disabled={count === 0}
                aria-label={`${t("button")} (${count})`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>
                  {t("button")} ({count})
                </span>
              </Button>
            )
          }
        />
      )}

      <AlertDialogContent className={cn("sm:max-w-md", className)}>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20">
            {isPending ? (
              <Loader2 className="size-6 animate-spin text-destructive" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-6" aria-hidden="true" />
            )}
          </AlertDialogMedia>
          <AlertDialogTitle>
            {isPending ? tCommon("archiving") : t("title", { count })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isPending ? t("progress") : t("description", { count })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {isPending && (
          <div className="space-y-2 py-2" data-slot="bulk-delete-progress">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>
                {progress.current} / {progress.total}
              </span>
              <span className="font-semibold text-foreground">{progress.percentage}%</span>
            </div>
            <Progress value={progress.percentage} className="h-2.5 w-full bg-muted" />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending || count === 0}
            className="gap-1.5"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>{tCommon("archiving")}</span>
              </>
            ) : (
              <span>{tCommon("archive")}</span>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
