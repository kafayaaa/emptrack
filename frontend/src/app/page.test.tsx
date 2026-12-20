import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import HomePage, { metadata } from "./page"

const mockIsLandingAuthenticated = vi.fn<() => Promise<boolean>>()

vi.mock("@/features/landing/lib/landing-auth.server", () => ({
  isLandingAuthenticated: () => mockIsLandingAuthenticated(),
}))

vi.mock("@/features/landing", () => ({
  LandingPageClient: ({
    isAuthenticated,
    currentYear,
  }: {
    isAuthenticated: boolean
    currentYear: number
  }) => (
    <div data-testid="mock-landing">
      auth={String(isAuthenticated)} year={currentYear}
    </div>
  ),
}))

describe("HomePage (EMPTRACK-198)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("mengekspor metadata SEO lengkap untuk landing page publik", () => {
    expect(metadata.title).toBeDefined()
    expect(metadata.description).toBeTruthy()
    expect(metadata.alternates?.canonical).toBe("/")
    expect(metadata.openGraph?.locale).toBe("id_ID")
    expect(metadata.robots).toEqual({ index: true, follow: true })
  })

  it("meneruskan isAuthenticated=false untuk pengunjung belum login", async () => {
    mockIsLandingAuthenticated.mockResolvedValue(false)
    const jsx = await HomePage()
    const html = renderToStaticMarkup(jsx)

    expect(html).toContain("auth=false")
  })

  it("meneruskan isAuthenticated=true untuk pengunjung sudah login", async () => {
    mockIsLandingAuthenticated.mockResolvedValue(true)
    const jsx = await HomePage()
    const html = renderToStaticMarkup(jsx)

    expect(html).toContain("auth=true")
  })
})
