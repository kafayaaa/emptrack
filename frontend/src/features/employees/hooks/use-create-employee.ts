"use client"

import { useRouter } from "next/navigation"
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { createEmployee, employeeKeys } from "../api/employees.api"
import { assetKeys } from "@/features/assets/api/asset-keys"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { EmployeeFormValues } from "../schema/employee-form.schema"
import type { EmployeeListResponse } from "../schema/employee.schema"
import type { Employee } from "../types"
import { isUnfilteredFirstPageEmployeeQuery } from "./employee-cache-utils"

export interface UseCreateEmployeeOptions {
  onSuccess?: (data: Employee) => void
  onError?: (error: Error) => void
  /**
   * Jika bernilai true, browser akan diarahkan langsung ke halaman detail karyawan baru.
   * Default: false (tetap di halaman dan menampilkan tombol aksi "Lihat Profil" di Toast).
   */
  redirectToDetail?: boolean
  /**
   * Nonaktifkan toast error default di hook saat form pemanggil menangani error sendiri
   * (mis. mapping 422/409 ke field RHF tanpa toast ganda).
   */
  suppressErrorToast?: boolean
}

/**
 * Custom hook untuk menambahkan karyawan baru via HTTP POST ke /api/employees.
 * Mengisi cache detail seketika (cache priming), mengoptimalkan update pada list cache,
 * menginvalidasi seluruh query list, dan memunculkan toast notifikasi interaktif.
 */
export function useCreateEmployee(options?: UseCreateEmployeeOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const t = useTranslations("employees.form")

  return useMutation({
    mutationFn: (values: EmployeeFormValues) => createEmployee(values),
    onSuccess: async (newEmployee) => {
      // 1. Cache priming: simpan detail karyawan baru ke cache agar navigasi instan
      queryClient.setQueryData(employeeKeys.detail(newEmployee.id), newEmployee)

      // 2. Optimistic prepend hanya ke query list halaman 1 tanpa filter/sort aktif
      for (const [queryKey, old] of queryClient.getQueriesData<EmployeeListResponse>({
        queryKey: employeeKeys.lists(),
      })) {
        if (!old?.data || !isUnfilteredFirstPageEmployeeQuery(queryKey)) continue
        if (old.data.some((emp) => emp.id === newEmployee.id)) continue
        const nextTotal = old.meta.total + 1
        queryClient.setQueryData<EmployeeListResponse>(queryKey, {
          ...old,
          data: [newEmployee, ...old.data].slice(0, old.meta.pageSize),
          meta: {
            ...old.meta,
            total: nextTotal,
            totalPages: Math.ceil(nextTotal / old.meta.pageSize),
          },
        })
      }

      // 3. Optimistic prepend hanya ke infinite list tanpa filter/sort aktif
      for (const [queryKey, old] of queryClient.getQueriesData<InfiniteData<EmployeeListResponse>>({
        queryKey: employeeKeys.infiniteLists(),
      })) {
        if (!old?.pages?.length || !isUnfilteredFirstPageEmployeeQuery(queryKey)) continue
        const firstPage = old.pages[0]
        const hasItem = old.pages.some((page) => page.data.some((emp) => emp.id === newEmployee.id))
        if (hasItem) continue
        const baseTotal = firstPage.meta.total ?? 0
        const nextTotal = baseTotal + 1
        queryClient.setQueryData<InfiniteData<EmployeeListResponse>>(queryKey, {
          ...old,
          pages: old.pages.map((page, idx) => {
            if (idx === 0) {
              return {
                ...page,
                data: [newEmployee, ...page.data].slice(0, page.meta.pageSize),
                meta: {
                  ...page.meta,
                  total: nextTotal,
                  totalPages: Math.ceil(nextTotal / page.meta.pageSize),
                },
              }
            }
            return {
              ...page,
              meta: {
                ...page.meta,
                total: nextTotal,
                totalPages: Math.ceil(nextTotal / page.meta.pageSize),
              },
            }
          }),
        })
      }

      // 4. Invalidate seluruh query list, aset terkait, dan ringkasan dashboard
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: employeeKeys.lists() }),
        queryClient.invalidateQueries({
          queryKey: employeeKeys.infiniteLists(),
        }),
        queryClient.invalidateQueries({ queryKey: assetKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.summary() }),
      ])

      // 3. Notifikasi Toast interaktif dengan tombol navigasi
      toast.success(t("createSuccessTitle"), {
        description: t("createSuccessDesc", {
          name: newEmployee.fullName,
          employeeNumber: newEmployee.employeeNumber,
        }),
        action: {
          label: t("viewProfileAction"),
          onClick: () => router.push(`/employees/${newEmployee.id}`),
        },
      })

      // 4. Redirect otomatis jika diminta
      if (options?.redirectToDetail) {
        router.push(`/employees/${newEmployee.id}`)
      }

      options?.onSuccess?.(newEmployee)
    },
    onError: (error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("createErrorTitle"), {
          description: error instanceof Error ? error.message : t("saveErrorFallback"),
        })
      }

      options?.onError?.(error instanceof Error ? error : new Error(String(error)))
    },
  })
}
