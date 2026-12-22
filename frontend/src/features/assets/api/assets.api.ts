import { z } from "zod"
import { apiClient } from "@/lib/api-client"
import {
  assetHistoryResponseSchema,
  assetSchema,
  type Asset,
  type AssetHistoryInputQuery,
  type AssetHistoryResponse,
  type AssetListInputQuery,
  type AssetListResponse,
} from "../schema/asset.schema"
import type {
  AssetFormValues,
  AssignAssetValues,
  ReturnAssetValues,
} from "../schema/asset-form.schema"

export const assetListResponseSchema = z.object({
  data: z.array(assetSchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
})

export { assetKeys } from "./asset-keys"

export interface RequestSignalOptions {
  signal?: AbortSignal
}

export async function getAssets(
  params?: AssetListInputQuery,
  options?: RequestSignalOptions,
): Promise<AssetListResponse> {
  return apiClient.get<AssetListResponse>("/api/assets", {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: assetListResponseSchema,
    signal: options?.signal,
  })
}

export async function getAssetById(id: string, options?: RequestSignalOptions): Promise<Asset> {
  return apiClient.get<Asset>(`/api/assets/${encodeURIComponent(id)}`, {
    schema: assetSchema,
    signal: options?.signal,
  })
}

export async function createAsset(
  data: AssetFormValues,
  options?: RequestSignalOptions,
): Promise<Asset> {
  return apiClient.post<Asset>("/api/assets", data, {
    schema: assetSchema,
    signal: options?.signal,
  })
}

export async function updateAsset(
  id: string,
  data: Partial<AssetFormValues>,
  options?: RequestSignalOptions,
): Promise<Asset> {
  return apiClient.patch<Asset>(`/api/assets/${encodeURIComponent(id)}`, data, {
    schema: assetSchema,
    signal: options?.signal,
  })
}

export async function deleteAsset(id: string, options?: RequestSignalOptions): Promise<void> {
  return apiClient.delete<void>(`/api/assets/${encodeURIComponent(id)}`, {
    signal: options?.signal,
  })
}

export const bulkDeleteAssetsResponseSchema = z.object({
  success: z.boolean(),
  message: z.string().optional(),
  deletedCount: z.number().int().nonnegative(),
})

export type BulkDeleteAssetsResponse = z.infer<typeof bulkDeleteAssetsResponseSchema>

export async function bulkDeleteAssets(
  ids: string[],
  options?: RequestSignalOptions,
): Promise<BulkDeleteAssetsResponse> {
  return apiClient.post<BulkDeleteAssetsResponse>(
    "/api/assets/bulk-delete",
    { ids },
    {
      schema: bulkDeleteAssetsResponseSchema,
      signal: options?.signal,
    },
  )
}

export async function assignAsset(
  id: string,
  data: AssignAssetValues,
  options?: RequestSignalOptions,
): Promise<Asset> {
  return apiClient.post<Asset>(`/api/assets/${encodeURIComponent(id)}/assign`, data, {
    schema: assetSchema,
    signal: options?.signal,
  })
}

export async function returnAsset(
  id: string,
  data?: ReturnAssetValues,
  options?: RequestSignalOptions,
): Promise<Asset> {
  return apiClient.post<Asset>(`/api/assets/${encodeURIComponent(id)}/return`, data ?? {}, {
    schema: assetSchema,
    signal: options?.signal,
  })
}

export async function getAssetHistory(
  id: string,
  params?: AssetHistoryInputQuery,
  options?: RequestSignalOptions,
): Promise<AssetHistoryResponse> {
  return apiClient.get<AssetHistoryResponse>(`/api/assets/${encodeURIComponent(id)}/history`, {
    params: params as Record<string, string | number | boolean | null | undefined>,
    schema: assetHistoryResponseSchema,
    signal: options?.signal,
  })
}
