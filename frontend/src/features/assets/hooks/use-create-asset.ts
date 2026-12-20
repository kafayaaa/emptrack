"use client"

import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { createAsset, assetKeys } from "../api"
import { dashboardKeys } from "@/features/dashboard/api/dashboard-keys"
import type { AssetFormValues } from "../schema/asset-form.schema"
import type { AssetListResponse } from "../schema/asset.schema"
import type { Asset } from "../types"
import { isUnfilteredFirstPageAssetQuery } from "./asset-cache-utils"

export interface UseCreateAssetOptions {
  onSuccess?: (data: Asset) => void
  onError?: (error: Error) => void
  redirectToDetail?: boolean
  /**
   * Nonaktifkan toast error default di hook saat form pemanggil menangani error sendiri
   * (mis. mapping 422/409 ke field RHF tanpa toast ganda).
   */
  suppressErrorToast?: boolean
}

/**
 * Custom hook untuk menambahkan aset baru via HTTP POST ke /api/assets (EMPTRACK-91).
 * Mengimplementasikan cache priming, optimasi paginated list cache, query invalidation,
 * dan toast feedback interaktif.
 */
export function useCreateAsset(options?: UseCreateAssetOptions) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const t = useTranslations("assets.form")
  const tStatus = useTranslations("assets.status")

  return useMutation({
    mutationFn: (values: AssetFormValues) => createAsset(values),
    onSuccess: async (newAsset) => {
      // 1. Cache priming: simpan detail aset baru ke cache
      queryClient.setQueryData(assetKeys.detail(newAsset.id), newAsset)

      // 2. Optimistic prepend hanya ke query list halaman 1 tanpa filter/sort aktif
      for (const [queryKey, old] of queryClient.getQueriesData<AssetListResponse>({
        queryKey: assetKeys.lists(),
      })) {
        if (!old?.data || !isUnfilteredFirstPageAssetQuery(queryKey)) continue
        if (old.data.some((ast) => ast.id === newAsset.id)) continue
        const nextTotal = old.meta.total + 1
        queryClient.setQueryData<AssetListResponse>(queryKey, {
          ...old,
          data: [newAsset, ...old.data].slice(0, old.meta.pageSize),
          meta: {
            ...old.meta,
            total: nextTotal,
            totalPages: Math.ceil(nextTotal / old.meta.pageSize),
          },
        })
      }

      // 3. Invalidate query list dan ringkasan dashboard agar sinkron penuh dengan server
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assetKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.summary() }),
      ])

      // 4. Toast notifikasi sukses dengan action button
      toast.success(t("createSuccess", { name: newAsset.name }), {
        description: t("createSuccessDesc", {
          tag: newAsset.assetTag,
          status: tStatus(newAsset.status),
        }),
        action: {
          label: t("viewDetailAction"),
          onClick: () => router.push(`/assets/${newAsset.id}`),
        },
      })

      // 5. Trigger opsional redirect atau custom callback
      if (options?.redirectToDetail) {
        router.push(`/assets/${newAsset.id}`)
      }

      options?.onSuccess?.(newAsset)
    },
    onError: (error: Error) => {
      if (!options?.suppressErrorToast) {
        toast.error(t("createErrorTitle"), {
          description: error.message || t("createErrorFallback"),
        })
      }
      options?.onError?.(error)
    },
  })
}
