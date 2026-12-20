import { beforeEach, describe, expect, it, vi } from "vitest"
import { serializeAuthActivityCookie } from "@/lib/auth-cookie"
import { isLandingAuthenticated } from "./landing-auth.server"

const mockGetServerAuthToken = vi.fn<() => Promise<string | undefined>>()
const mockGetServerAuthActivityCookie = vi.fn<() => Promise<string | undefined>>()

vi.mock("@/lib/auth-server", () => ({
  getServerAuthToken: () => mockGetServerAuthToken(),
  getServerAuthActivityCookie: () => mockGetServerAuthActivityCookie(),
}))

describe("isLandingAuthenticated (EMPTRACK-198)", () => {
  const nowMs = 1_700_000_000_000

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("mengembalikan false ketika token cookie tidak tersedia", async () => {
    mockGetServerAuthToken.mockResolvedValue(undefined)
    mockGetServerAuthActivityCookie.mockResolvedValue(undefined)

    await expect(isLandingAuthenticated(nowMs)).resolves.toBe(false)
    expect(mockGetServerAuthActivityCookie).not.toHaveBeenCalled()
  })

  it("mengembalikan true ketika token tersedia dan cookie aktivitas masih aktif", async () => {
    mockGetServerAuthToken.mockResolvedValue("sanctum-token")
    mockGetServerAuthActivityCookie.mockResolvedValue(
      serializeAuthActivityCookie({
        lastActivityAt: nowMs - 5 * 60_000,
        expiresAt: nowMs + 60 * 60_000,
        idleTimeoutMinutes: 60,
      }),
    )

    await expect(isLandingAuthenticated(nowMs)).resolves.toBe(true)
  })

  it("mengembalikan true ketika token tersedia namun cookie aktivitas belum ada (sesi lama)", async () => {
    mockGetServerAuthToken.mockResolvedValue("sanctum-token")
    mockGetServerAuthActivityCookie.mockResolvedValue(undefined)

    await expect(isLandingAuthenticated(nowMs)).resolves.toBe(true)
  })

  it("mengembalikan false ketika cookie aktivitas sudah melewati idle timeout", async () => {
    mockGetServerAuthToken.mockResolvedValue("sanctum-token")
    mockGetServerAuthActivityCookie.mockResolvedValue(
      serializeAuthActivityCookie({
        lastActivityAt: nowMs - 61 * 60_000,
        expiresAt: nowMs + 60 * 60_000,
        idleTimeoutMinutes: 60,
      }),
    )

    await expect(isLandingAuthenticated(nowMs)).resolves.toBe(false)
  })

  it("mengembalikan false ketika cookie aktivitas sudah melewati absolute expiresAt", async () => {
    mockGetServerAuthToken.mockResolvedValue("sanctum-token")
    mockGetServerAuthActivityCookie.mockResolvedValue(
      serializeAuthActivityCookie({
        lastActivityAt: nowMs - 60_000,
        expiresAt: nowMs - 1_000,
        idleTimeoutMinutes: 60,
      }),
    )

    await expect(isLandingAuthenticated(nowMs)).resolves.toBe(false)
  })
})
