import { describe, it, expect, vi, beforeEach } from "vitest"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useCreateEmployee } from "./use-create-employee"
import * as apiModule from "../api/employees.api"
import { employeeKeys } from "../api/employees.api"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { Employee } from "../types"
import type { EmployeeListResponse } from "../schema/employee.schema"

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>()
  const { createTestNextIntlMockFromActual } = await import("@/test/next-intl-hook-mock")
  return createTestNextIntlMockFromActual(actual)
})

const mockPush = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>()
  return {
    ...actual,
    useMutation: vi.fn(),
    useQueryClient: vi.fn(),
  }
})

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

describe("useCreateEmployee", () => {
  const mockInvalidateQueries = vi.fn().mockResolvedValue(undefined)
  const mockGetQueriesData = vi.fn().mockReturnValue([])
  const mockSetQueryData = vi.fn()
  const mockSetQueriesData = vi.fn()
  const mockMutate = vi.fn()
  const mockMutateAsync = vi.fn()

  const dummyCreatedEmployee: Employee = {
    id: "emp-101",
    employeeNumber: "EMP-00101",
    fullName: "Dewi Lestari",
    email: "dewi.lestari@perusahaan.com",
    phone: "+62 812-9876-5432",
    department: "Engineering",
    position: "QA Engineer",
    status: "active",
    hireDate: "2024-02-01",
    isManager: false,
    managerId: null,
    projectId: "1",
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useQueryClient).mockReturnValue({
      invalidateQueries: mockInvalidateQueries,
      getQueriesData: mockGetQueriesData,
      setQueryData: mockSetQueryData,
      setQueriesData: mockSetQueriesData,
    } as unknown as ReturnType<typeof useQueryClient>)

    vi.mocked(useMutation).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: mockMutateAsync,
      isPending: false,
      isSuccess: false,
      isError: false,
    } as unknown as ReturnType<typeof useMutation>)
  })

  it("menginisialisasi useMutation dengan benar", () => {
    useCreateEmployee()

    expect(useMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        mutationFn: expect.any(Function),
        onSuccess: expect.any(Function),
        onError: expect.any(Function),
      }),
    )
  })

  it("memanggil createEmployee API di dalam mutationFn", async () => {
    const createEmployeeSpy = vi
      .spyOn(apiModule, "createEmployee")
      .mockResolvedValue(dummyCreatedEmployee)

    useCreateEmployee()

    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as {
      mutationFn: (values: unknown) => Promise<Employee>
    }

    const payload = {
      employeeNumber: "EMP-00101",
      fullName: "Dewi Lestari",
      email: "dewi.lestari@perusahaan.com",
      phone: "+62 812-9876-5432",
      department: "Engineering",
      position: "QA Engineer",
      status: "active" as const,
      hireDate: "2024-02-01",
      isManager: false,
      managerId: null,
      projectId: "1",
    }

    const result = await mutationConfig.mutationFn(payload)
    expect(createEmployeeSpy).toHaveBeenCalledWith(payload)
    expect(result).toEqual(dummyCreatedEmployee)
  })

  it("mengisi cache detail, hanya prepend ke page 1 tanpa filter, dan menginvalidasi list/asset/dashboard", async () => {
    const unfilteredPage1Key = employeeKeys.list({ page: 1, pageSize: 2 })
    const page2Key = employeeKeys.list({ page: 2, pageSize: 2 })
    const filteredKey = employeeKeys.list({ page: 1, pageSize: 2, search: "Budi" })

    const sampleList: EmployeeListResponse = {
      data: [
        { ...dummyCreatedEmployee, id: "emp-1" },
        { ...dummyCreatedEmployee, id: "emp-2" },
      ],
      meta: { page: 1, pageSize: 2, total: 2, totalPages: 1 },
    }

    mockGetQueriesData.mockImplementation(({ queryKey }: { queryKey: readonly unknown[] }) => {
      if (queryKey[1] === "list") {
        return [
          [unfilteredPage1Key, sampleList],
          [page2Key, { ...sampleList, meta: { page: 2, pageSize: 2, total: 4, totalPages: 2 } }],
          [filteredKey, sampleList],
        ]
      }
      return []
    })

    const onSuccessCallback = vi.fn()
    useCreateEmployee({ onSuccess: onSuccessCallback })

    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as {
      onSuccess: (data: Employee) => Promise<void>
    }

    await mutationConfig.onSuccess(dummyCreatedEmployee)

    // Cache priming detail
    expect(mockSetQueryData).toHaveBeenCalledWith(
      employeeKeys.detail(dummyCreatedEmployee.id),
      dummyCreatedEmployee,
    )

    // Hanya prepend ke page 1 unfiltered & tetap menjaga pageSize
    expect(mockSetQueryData).toHaveBeenCalledWith(
      unfilteredPage1Key,
      expect.objectContaining({
        data: [dummyCreatedEmployee, sampleList.data[0]],
        meta: expect.objectContaining({ total: 3, totalPages: 2 }),
      }),
    )
    expect(mockSetQueryData).not.toHaveBeenCalledWith(page2Key, expect.anything())
    expect(mockSetQueryData).not.toHaveBeenCalledWith(filteredKey, expect.anything())

    // Invalidation list queries, assetKeys, dan dashboard summary
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: employeeKeys.lists(),
    })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: employeeKeys.infiniteLists(),
    })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: assetKeys.all,
    })
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: dashboardKeys.summary(),
    })

    // Toast notification
    expect(toast.success).toHaveBeenCalledWith(
      "Karyawan Berhasil Ditambahkan",
      expect.objectContaining({
        description: expect.stringContaining("Dewi Lestari"),
        action: expect.objectContaining({
          label: "Lihat Profil",
          onClick: expect.any(Function),
        }),
      }),
    )

    // Invoke action click to test navigation
    const toastCall = vi.mocked(toast.success).mock.calls[0][1] as {
      action?: { onClick: () => void }
    }
    toastCall.action?.onClick()
    expect(mockPush).toHaveBeenCalledWith(`/employees/${dummyCreatedEmployee.id}`)

    expect(onSuccessCallback).toHaveBeenCalledWith(dummyCreatedEmployee)
  })

  it("melakukan redirect otomatis ke halaman detail jika redirectToDetail bernilai true", async () => {
    useCreateEmployee({ redirectToDetail: true })

    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as {
      onSuccess: (data: Employee) => Promise<void>
    }

    await mutationConfig.onSuccess(dummyCreatedEmployee)
    expect(mockPush).toHaveBeenCalledWith(`/employees/${dummyCreatedEmployee.id}`)
  })

  it("memicu toast error dan memanggil onError callback pada onError", () => {
    const onErrorCallback = vi.fn()
    useCreateEmployee({ onError: onErrorCallback })

    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as {
      onError: (error: Error) => void
    }

    const testError = new Error("Koneksi gagal")
    mutationConfig.onError(testError)

    expect(toast.error).toHaveBeenCalledWith(
      "Gagal Menambahkan Karyawan",
      expect.objectContaining({
        description: "Koneksi gagal",
      }),
    )
    expect(onErrorCallback).toHaveBeenCalledWith(testError)
  })

  it("menekan toast error di hook ketika suppressErrorToast bernilai true", () => {
    const onErrorCallback = vi.fn()
    useCreateEmployee({ onError: onErrorCallback, suppressErrorToast: true })

    const mutationConfig = vi.mocked(useMutation).mock.calls[0][0] as {
      onError: (error: Error) => void
    }

    const testError = new Error("Validasi gagal")
    mutationConfig.onError(testError)

    expect(toast.error).not.toHaveBeenCalled()
    expect(onErrorCallback).toHaveBeenCalledWith(testError)
  })
})
