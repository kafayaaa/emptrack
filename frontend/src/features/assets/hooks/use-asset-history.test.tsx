import { describe, it, expect, vi, beforeEach } from "vitest"
import { useQuery } from "@tanstack/react-query"
import { useAssetHistory } from "./use-asset-history"
import * as apiModule from "../api/assets.api"
import { assetKeys } from "../api/asset-keys"

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>()
  return {
    ...actual,
    useQuery: vi.fn(),
  }
})

describe("useAssetHistory hook (EMPTRACK-194)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useQuery>)
  })

  it("mendaftarkan queryKey historyList dan memanggil getAssetHistory dengan AbortSignal", async () => {
    const spy = vi
      .spyOn(apiModule, "getAssetHistory")
      .mockResolvedValue({ data: [], meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 } })

    const params = { page: 1, pageSize: 10 }
    useAssetHistory("ast-42", params)

    const options = vi.mocked(useQuery).mock.calls[0][0]
    expect(options.queryKey).toEqual(assetKeys.historyList("ast-42", params))
    expect(options.enabled).toBe(true)

    const signal = new AbortController().signal
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (options.queryFn as any)({ signal })
    expect(spy).toHaveBeenCalledWith("ast-42", params, { signal })
  })

  it("menonaktifkan query bila assetId kosong atau enabled=false", () => {
    useAssetHistory("   ", { page: 1, pageSize: 10 })
    expect(vi.mocked(useQuery).mock.calls[0][0].enabled).toBe(false)

    useAssetHistory("ast-42", { page: 1, pageSize: 10 }, { enabled: false })
    expect(vi.mocked(useQuery).mock.calls[1][0].enabled).toBe(false)
  })
})
