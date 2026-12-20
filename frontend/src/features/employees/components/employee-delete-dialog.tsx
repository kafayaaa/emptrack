"use client"

import * as React from "react"
import { Loader2, Trash2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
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

import { useDeleteEmployee } from "../hooks/use-delete-employee"
import type { Employee } from "../types"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface EmployeeDeleteDialogProps {
  employee: Pick<Employee, "id" | "fullName" | "employeeNumber">
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  redirectToIndex?: boolean
  className?: string
}

export function EmployeeDeleteDialog({
  employee,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  redirectToIndex = false,
  className,
}: EmployeeDeleteDialogProps) {
  const t = useTranslations("employees.form")
  const tCommon = useTranslations("common")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useDeleteEmployee({
    employeeName: employee.fullName,
    redirectToIndex,
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending && !nextOpen) return
      setIsOpen(nextOpen)
    },
    [isPending, setIsOpen],
  )

  const handleConfirmDelete = React.useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      if (isPending) return
      try {
        await mutateAsync(employee.id)
        setIsOpen(false)
      } catch {
        // Error telah ditangani via toast oleh useDeleteEmployee
      }
    },
    [employee.id, isPending, mutateAsync, setIsOpen],
  )

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          trigger ? (
            (trigger as React.ReactElement)
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs text-destructive hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
              aria-label={`${t("deleteTrigger")} ${employee.fullName}`}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>{t("deleteTrigger")}</span>
            </Button>
          )
        }
      />

      <AlertDialogContent className={cn("sm:max-w-md", className)}>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20">
            <Trash2 className="size-6" aria-hidden="true" />
          </AlertDialogMedia>
          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("deleteDescription", {
              name: employee.fullName,
              employeeNumber: employee.employeeNumber,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isPending}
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
