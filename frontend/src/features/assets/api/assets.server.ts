import "server-only"
import { getServerAuthToken } from "@/lib/auth-server"
import { fetchLaravelBackend } from "@/lib/bff-proxy"
import { assetSchema, laravelAssetItemSchema, type Asset } from "../schema/asset.schema"

/**
 * Server-only fetcher to retrieve asset details from Laravel API v1 (EMPTRACK-180).
 */
export async function getAssetByIdServer(id: string): Promise<Asset | null> {
  if (!id || typeof id !== "string" || !id.trim()) {
    return null
  }

  const token = await getServerAuthToken()
  if (!token) {
    return null
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/assets/${encodeURIComponent(id.trim())}`, {
      token,
      revalidate: 60,
    })

    if (!res.ok) {
      return null
    }

    const upstreamJson: unknown = await res.json()
    const wrapped = laravelAssetItemSchema.safeParse(upstreamJson)
    if (wrapped.success) {
      return wrapped.data.data
    }

    const direct = assetSchema.safeParse(upstreamJson)
    return direct.success ? direct.data : null
  } catch {
    return null
  }
}
