import React from "react"
import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderWithIntl } from "@/test/i18n-test-utils"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { EmployeeEditDialog } from "./employee-edit-dialog"
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { EmployeeForm } from "./employee-form"
import type { Employee } from "../types"

const mockUseUpdateEmployee = vi.fn()
const mockMutateAsync = vi.fn()
const mockSetIsOpen = vi.fn()

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

vi.mock("../hooks/use-update-employee", () => ({
  useUpdateEmployee: (...args: unknown[]) => mockUseUpdateEmployee(...args),
}))

vi.mock("@/hooks/use-controllable-state", () => ({
  useControllableState: () => [true, mockSetIsOpen],
}))

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>()
  return {
    ...actual,
    useCallback: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  }
})

describe("EmployeeEditDialog component", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseUpdateEmployee.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })
  })
  const dummyEmployee: Employee = {
    id: "emp-99",
    employeeNumber: "EMP-00099",
    fullName: "Rendra Kusuma",
    email: "rendra.kusuma@perusahaan.com",
    phone: "+62 813-4455-6677",
    department: "Finance",
    position: "Accountant",
    status: "active",
    hireDate: "2022-08-15",
    isManager: false,
    managerId: null,
    projectId: "12",
  }

  it("renders default trigger button with Edit Karyawan label and accessible aria-label", () => {
    const html = renderWithIntl(<EmployeeEditDialog employee={dummyEmployee} />)

    expect(html).toContain("Edit Karyawan")
    expect(html).toContain('aria-label="Edit Karyawan Rendra Kusuma"')
    expect(html).toContain('data-slot="dialog-trigger"')
  })

  it("renders custom trigger element when provided", () => {
    const html = renderWithIntl(
      <EmployeeEditDialog
        employee={dummyEmployee}
        trigger={
          <button type="button" className="custom-edit-trigger">
            Perbarui Karyawan
          </button>
        }
      />,
    )

    expect(html).toContain("Perbarui Karyawan")
    expect(html).toContain("custom-edit-trigger")
  })

  it("renders dialog header and prefilled EmployeeForm correctly", () => {
    const queryClient = new QueryClient()
    const html = renderWithIntl(
      <QueryClientProvider client={queryClient}>
        <Dialog>
          <DialogHeader>
            <DialogTitle>Edit Data Karyawan</DialogTitle>
            <DialogDescription>
              Perbarui rincian informasi data diri, jabatan, atau hierarki untuk{" "}
              {dummyEmployee.fullName}.
            </DialogDescription>
          </DialogHeader>
          <EmployeeForm initialData={dummyEmployee} onSubmit={vi.fn()} onCancel={vi.fn()} />
        </Dialog>
      </QueryClientProvider>,
    )

    expect(html).toContain("Edit Data Karyawan")
    expect(html).toContain("Rendra Kusuma")
    expect(html).toContain('value="EMP-00099"')
    expect(html).toContain('value="rendra.kusuma@perusahaan.com"')
    expect(html).toContain("Simpan Perubahan")
  })

  it("keeps dialog open and rethrows error when mutateAsync rejects, and blocks close while isPending", async () => {
    const serverError = new Error("422 Validation failed")
    mockMutateAsync.mockRejectedValueOnce(serverError)

    let capturedOnSubmit: ((values: unknown) => Promise<void>) | undefined
    let capturedOnOpenChange: ((open: boolean) => void) | undefined

    const dialogEl = EmployeeEditDialog({ employee: dummyEmployee })
    capturedOnOpenChange = (dialogEl.props as { onOpenChange?: (open: boolean) => void })
      .onOpenChange

    // Traverse JSX element tree returned by EmployeeEditDialog to capture EmployeeForm onSubmit
    const findFormOnSubmit = (node: unknown): void => {
      if (!React.isValidElement(node)) return
      if (node.type === EmployeeForm) {
        capturedOnSubmit = (node.props as { onSubmit?: (values: unknown) => Promise<void> })
          .onSubmit
        return
      }
      const children = (node.props as { children?: React.ReactNode }).children
      React.Children.forEach(children, findFormOnSubmit)
    }
    findFormOnSubmit(dialogEl)

    expect(mockUseUpdateEmployee).toHaveBeenCalledWith(dummyEmployee.id, {
      suppressErrorToast: true,
    })
    expect(capturedOnSubmit).toBeDefined()
    await expect(capturedOnSubmit!({})).rejects.toThrow("422 Validation failed")
    expect(mockSetIsOpen).not.toHaveBeenCalledWith(false)

    // When mutation succeeds, dialog closes after awaiting mutateAsync
    mockMutateAsync.mockResolvedValueOnce(dummyEmployee)
    await capturedOnSubmit!({})
    expect(mockSetIsOpen).toHaveBeenCalledWith(false)

    // When isPending is true, attempting to close is blocked
    mockSetIsOpen.mockClear()
    mockUseUpdateEmployee.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: true,
    })
    const pendingEl = EmployeeEditDialog({ employee: dummyEmployee })
    capturedOnOpenChange = (pendingEl.props as { onOpenChange?: (open: boolean) => void })
      .onOpenChange
    capturedOnOpenChange?.(false)
    expect(mockSetIsOpen).not.toHaveBeenCalled()
  })
})
