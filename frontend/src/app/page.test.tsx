import React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import HomePage, { generateMetadata } from "./page"
import { resetTestServerLocale, setTestServerLocale } from "@/test/next-intl-server"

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
    resetTestServerLocale()
  })

  it("mengekspor metadata SEO lengkap untuk landing page publik (ID & EN)", async () => {
    const idMeta = await generateMetadata()
    expect(idMeta.title).toBeDefined()
    expect(idMeta.description).toBeTruthy()
    expect(idMeta.alternates?.canonical).toBe("/")
    expect(idMeta.openGraph?.locale).toBe("id_ID")
    expect(idMeta.robots).toEqual({ index: true, follow: true })

    setTestServerLocale("en")
    const enMeta = await generateMetadata()
    expect(enMeta.openGraph?.locale).toBe("en_US")
    expect(enMeta.description).not.toBe(idMeta.description)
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
