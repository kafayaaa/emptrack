import { describe, it, expect, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import AssetNotFound, { generateMetadata } from "./not-found"
import { resetTestServerLocale, setTestServerLocale } from "@/test/next-intl-server"

describe("AssetNotFound (/assets/[id]/not-found.tsx) (EMPTRACK-92)", () => {
  beforeEach(() => {
    resetTestServerLocale()
  })

  it("merender informasi tidak ditemukan dengan semantic region notice dan back button", async () => {
    const html = renderToStaticMarkup(await AssetNotFound())

    expect(html).toContain('data-testid="asset-not-found"')
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Pemberitahuan aset tidak ditemukan"')
    expect(html).toContain("Aset Tidak Ditemukan</h1>")
    expect(html).toContain("Kembali ke Daftar Aset")
    expect(html).toContain('href="/assets"')

    setTestServerLocale("en")
    const enHtml = renderToStaticMarkup(await AssetNotFound())
    expect(enHtml).toContain("Asset Not Found</h1>")
    expect(enHtml).toContain("Back to Assets")
  })

  it("memiliki metadata title dan robots noindex", async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe("Aset Tidak Ditemukan")
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })
})
