import { describe, it, expect, vi, beforeEach } from "vitest"
import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClientContext, type QueryClient } from "@tanstack/react-query"
import { usePrefetchAsset } from "./use-prefetch-asset"
import { ASSET_DETAIL_CACHE_CONFIG } from "./use-asset"
import { assetKeys } from "../api/asset-keys"

describe("usePrefetchAsset hook (EMPTRACK-92)", () => {
  const mockPrefetchQuery = vi.fn()
  const mockQueryClient = {
    prefetchQuery: mockPrefetchQuery,
  } as unknown as QueryClient
  const captured: { current: ReturnType<typeof usePrefetchAsset> | null } = { current: null }

  function TestHookComponent() {
    captured.current = usePrefetchAsset()
    return <div data-testid="test-hook" />
  }

  function renderHook(
    client: QueryClient | null = mockQueryClient,
  ): ReturnType<typeof usePrefetchAsset> {
    captured.current = null
    renderToStaticMarkup(
      client ? (
        <QueryClientContext.Provider value={client}>
          <TestHookComponent />
        </QueryClientContext.Provider>
      ) : (
        <TestHookComponent />
      ),
    )
    const value = captured.current as ReturnType<typeof usePrefetchAsset> | null
    if (!value) {
      throw new Error("Failed to render TestHookComponent")
    }
    return value
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("memanggil queryClient.prefetchQuery dengan queryKey dan staleTime yang tepat untuk ID valid", () => {
    const { prefetchAsset } = renderHook()

    prefetchAsset("ast-101")

    expect(mockPrefetchQuery).toHaveBeenCalledTimes(1)
    expect(mockPrefetchQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: assetKeys.detail("ast-101"),
        staleTime: ASSET_DETAIL_CACHE_CONFIG.STALE_TIME,
      }),
    )
  })

  it("mengabaikan panggilan prefetch jika ID bernilai null, undefined, atau string kosong", () => {
    const { prefetchAsset } = renderHook()

    prefetchAsset(null)
    prefetchAsset(undefined)
    prefetchAsset("   ")

    expect(mockPrefetchQuery).not.toHaveBeenCalled()
  })

  it("no-op secara aman ketika dirender di luar QueryClientProvider", () => {
    const { prefetchAsset } = renderHook(null)

    expect(() => prefetchAsset("ast-101")).not.toThrow()
    expect(mockPrefetchQuery).not.toHaveBeenCalled()
  })
})
