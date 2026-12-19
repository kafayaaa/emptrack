import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { ApiError } from "@/lib/api-client"
import {
  handleUnauthorizedClientError,
  makeQueryClient,
  resetAuthRedirectState,
  shouldRetryRequest,
} from "./query-client"

describe("query-client auth lifecycle & retry policy (EMPTRACK-188)", () => {
  const originalWindow = globalThis.window

  beforeEach(() => {
    resetAuthRedirectState()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalWindow === undefined) {
      // @ts-expect-error cleanup stub in node environment
      delete globalThis.window
    }
  })

  it("mematikan retry untuk status 4xx dan hanya retry 1 kali untuk error 5xx atau jaringan", () => {
    expect(shouldRetryRequest(0, new ApiError(400, "Bad Request"))).toBe(false)
    expect(shouldRetryRequest(0, new ApiError(401, "Unauthenticated"))).toBe(false)
    expect(shouldRetryRequest(0, new ApiError(403, "Forbidden"))).toBe(false)
    expect(shouldRetryRequest(0, new ApiError(404, "Not Found"))).toBe(false)
    expect(shouldRetryRequest(0, new ApiError(422, "Validation Error"))).toBe(false)
    expect(shouldRetryRequest(0, new ApiError(429, "Too Many Requests"))).toBe(false)

    expect(shouldRetryRequest(0, new ApiError(500, "Server Error"))).toBe(true)
    expect(shouldRetryRequest(1, new ApiError(500, "Server Error"))).toBe(false)
    expect(shouldRetryRequest(0, new Error("Network failure"))).toBe(true)
    expect(shouldRetryRequest(1, new Error("Network failure"))).toBe(false)
  })

  it("membersihkan cache dan redirect sekali ke /login?reason=... saat QueryCache/MutationCache menerima 401", async () => {
    const assignMock = vi.fn()
    vi.stubGlobal("window", {
      location: {
        pathname: "/employees",
        search: "?page=2",
        assign: assignMock,
      },
    })

    const queryClient = makeQueryClient()
    queryClient.setQueryData(["employees", "list"], [{ id: "1" }])
    const clearSpy = vi.spyOn(queryClient, "clear")

    // Trigger via QueryCache
    await expect(
      queryClient.fetchQuery({
        queryKey: ["employees", "failing"],
        queryFn: async () => {
          throw new ApiError(401, "Session expired due to inactivity.")
        },
        retry: shouldRetryRequest,
      }),
    ).rejects.toThrow("Session expired due to inactivity.")

    expect(clearSpy).toHaveBeenCalledTimes(1)
    expect(queryClient.getQueryData(["employees", "list"])).toBeUndefined()
    expect(assignMock).toHaveBeenCalledTimes(1)
    expect(assignMock).toHaveBeenCalledWith("/login?reason=idle&redirect=%2Femployees%3Fpage%3D2")

    // Panggilan 401 berikutnya (mis. dari MutationCache) membersihkan cache tapi tidak memicu redirect ganda
    const mutation = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => {
        throw new ApiError(401, "Unauthenticated.")
      },
    })
    await expect(mutation.execute(undefined)).rejects.toThrow("Unauthenticated.")

    expect(clearSpy).toHaveBeenCalledTimes(2)
    expect(assignMock).toHaveBeenCalledTimes(1)
  })

  it("tidak redirect saat sudah berada di /login atau saat error bukan 401", () => {
    const assignMock = vi.fn()
    vi.stubGlobal("window", {
      location: {
        pathname: "/login",
        search: "",
        assign: assignMock,
      },
    })

    const queryClient = makeQueryClient()
    const clearSpy = vi.spyOn(queryClient, "clear")

    handleUnauthorizedClientError(new ApiError(500, "Server error"), queryClient)
    expect(clearSpy).not.toHaveBeenCalled()
    expect(assignMock).not.toHaveBeenCalled()

    handleUnauthorizedClientError(new ApiError(401, "Invalid email or password."), queryClient)
    expect(clearSpy).toHaveBeenCalledTimes(1)
    expect(assignMock).not.toHaveBeenCalled()
  })
})
