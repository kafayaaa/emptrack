"use client"

import { keepPreviousData, useQuery, type UseQueryOptions } from "@tanstack/react-query"
import { assetKeys, getAssetHistory } from "../api"
import type { AssetHistoryInputQuery, AssetHistoryResponse } from "../schema/asset.schema"

export type UseAssetHistoryOptions = Omit<
  UseQueryOptions<
    AssetHistoryResponse,
    Error,
    AssetHistoryResponse,
    ReturnType<typeof assetKeys.historyList>
  >,
  "queryKey" | "queryFn"
>

export const ASSET_HISTORY_CACHE_CONFIG = {
  STALE_TIME: 60 * 1000, // 1 minute
  GC_TIME: 10 * 60 * 1000, // 10 minutes
} as const

/**
 * Hook untuk mengambil riwayat penugasan aset (JSONB snapshots) secara paginated (EMPTRACK-194).
 */
export function useAssetHistory(
  id: string,
  params?: AssetHistoryInputQuery,
  options?: UseAssetHistoryOptions,
) {
  const { enabled = true, ...restOptions } = options ?? {}

  return useQuery({
    queryKey: assetKeys.historyList(id, params),
    queryFn: ({ signal }) => getAssetHistory(id, params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: ASSET_HISTORY_CACHE_CONFIG.STALE_TIME,
    gcTime: ASSET_HISTORY_CACHE_CONFIG.GC_TIME,
    ...restOptions,
    enabled: Boolean(id && id.trim().length > 0) && enabled,
  })
}
