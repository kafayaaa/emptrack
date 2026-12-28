import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { QueryClient } from "@tanstack/react-query"
import { completeLogoutRedirect, performLogoutRedirect } from "./logout"

describe("logout redirect helpers (EMPTRACK-205)", () => {
  const replaceMock = vi.fn()

  beforeEach(() => {
    replaceMock.mockReset()
    vi.stubGlobal("window", {
      location: {
        replace: replaceMock,
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("performLogoutRedirect menjalankan cancelQueries -> logoutAction -> clear -> location.replace('/login')", async () => {
    const order: string[] = []
    const queryClient = {
      cancelQueries: vi.fn(async () => {
        order.push("cancelQueries")
      }),
      clear: vi.fn(() => {
        order.push("clear")
      }),
    } as unknown as QueryClient

    const logoutAction = vi.fn(async () => {
      order.push("logoutAction")
    })
    replaceMock.mockImplementation(() => {
      order.push("location.replace")
    })

    await performLogoutRedirect(queryClient, logoutAction)

    expect(order).toEqual(["cancelQueries", "logoutAction", "clear", "location.replace"])
    expect(replaceMock).toHaveBeenCalledTimes(1)
    expect(replaceMock).toHaveBeenCalledWith("/login")
  })

  it("performLogoutRedirect tidak menghapus cache atau redirect jika logoutAction gagal", async () => {
    const queryClient = {
      cancelQueries: vi.fn(async () => undefined),
      clear: vi.fn(),
    } as unknown as QueryClient

    await expect(
      performLogoutRedirect(queryClient, async () => {
        throw new Error("Network error")
      }),
    ).rejects.toThrow("Network error")

    expect(queryClient.cancelQueries).toHaveBeenCalledTimes(1)
    expect(queryClient.clear).not.toHaveBeenCalled()
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it("completeLogoutRedirect membatalkan query, membersihkan cache, lalu redirect ke /login", async () => {
    const order: string[] = []
    const queryClient = {
      cancelQueries: vi.fn(async () => {
        order.push("cancelQueries")
      }),
      clear: vi.fn(() => {
        order.push("clear")
      }),
    } as unknown as QueryClient
    replaceMock.mockImplementation(() => {
      order.push("location.replace")
    })

    await completeLogoutRedirect(queryClient)

    expect(order).toEqual(["cancelQueries", "clear", "location.replace"])
    expect(replaceMock).toHaveBeenCalledWith("/login")
  })
})
