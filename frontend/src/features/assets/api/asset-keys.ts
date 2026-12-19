import { createQueryKeyFactory } from "@/lib/query-keys"
import type { AssetHistoryInputQuery, AssetListInputQuery } from "../schema/asset.schema"

type InfiniteAssetParams = Omit<AssetListInputQuery, "page">

/**
 * Standardized Query Key Factory for Asset domain (EMPTRACK-87 / EMPTRACK-194).
 *
 * Provides strictly typed, hierarchical query key tuples for cache access,
 * invalidations, optimistic updates, and prefetching across all asset views.
 *
 * Structure:
 * - assetKeys.all -> ["assets"]
 * - assetKeys.lists() -> ["assets", "list"]
 * - assetKeys.list(params) -> ["assets", "list", params]
 * - assetKeys.infiniteLists() -> ["assets", "infinite-list"]
 * - assetKeys.infiniteList(params) -> ["assets", "infinite-list", params]
 * - assetKeys.details() -> ["assets", "detail"]
 * - assetKeys.detail(id) -> ["assets", "detail", id]
 * - assetKeys.histories() -> ["assets", "history"]
 * - assetKeys.history(id) -> ["assets", "history", id]
 * - assetKeys.historyList(id, params) -> ["assets", "history", id, params]
 */
export const assetKeys = createQueryKeyFactory<
  "assets",
  AssetListInputQuery,
  InfiniteAssetParams,
  string,
  {
    histories: () => readonly ["assets", "history"]
    history: (id: string) => readonly ["assets", "history", string]
    historyList: (
      id: string,
      params?: AssetHistoryInputQuery,
    ) => readonly ["assets", "history", string, AssetHistoryInputQuery | undefined]
  }
>("assets", {
  histories: () => ["assets", "history"] as const,
  history: (id: string) => ["assets", "history", id] as const,
  historyList: (id: string, params?: AssetHistoryInputQuery) =>
    ["assets", "history", id, params] as const,
})
