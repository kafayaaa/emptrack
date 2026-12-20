"use client"

import * as React from "react"
import { Pencil } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { EmployeeForm } from "./employee-form"
import { useUpdateEmployee } from "../hooks/use-update-employee"
import type { EmployeeFormValues } from "../schema/employee-form.schema"
import type { Employee } from "../types"
import { useControllableState } from "@/hooks/use-controllable-state"

export interface EmployeeEditDialogProps {
  employee: Employee
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}

export function EmployeeEditDialog({
  employee,
  trigger,
  open: controlledOpen,
  onOpenChange: setControlledOpen,
  className,
}: EmployeeEditDialogProps) {
  const t = useTranslations("employees.form")
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: false,
    onChange: setControlledOpen,
  })

  const { mutateAsync, isPending } = useUpdateEmployee(employee.id, {
    suppressErrorToast: true,
  })

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (isPending && !nextOpen) return
      setIsOpen(nextOpen)
    },
    [isPending, setIsOpen],
  )

  const handleSubmit = React.useCallback(
    async (values: EmployeeFormValues) => {
      if (isPending) return
      await mutateAsync(values)
      setIsOpen(false)
    },
    [isPending, mutateAsync, setIsOpen],
  )

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          trigger ? (
            (trigger as React.ReactElement)
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              aria-label={`${t("editTrigger")} ${employee.fullName}`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>{t("editTrigger")}</span>
            </Button>
          )
        }
      />

      <DialogContent
        showCloseButton={!isPending}
        className={cn("max-h-[90vh] w-full max-w-2xl overflow-hidden p-0 sm:max-w-2xl", className)}
      >
        <div className="flex max-h-[90vh] flex-col">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">{t("editTitle")}</DialogTitle>
            <DialogDescription>
              {t("editDescription", { name: employee.fullName })}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4">
            <EmployeeForm
              initialData={employee}
              onSubmit={handleSubmit}
              onCancel={() => {
                if (!isPending) setIsOpen(false)
              }}
              isSubmitting={isPending}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
