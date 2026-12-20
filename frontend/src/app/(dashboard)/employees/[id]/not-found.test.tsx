import { describe, it, expect, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import EmployeeNotFound, { generateMetadata } from "./not-found"
import { resetTestServerLocale, setTestServerLocale } from "@/test/next-intl-server"

describe("EmployeeNotFound (/employees/[id]/not-found.tsx)", () => {
  beforeEach(() => {
    resetTestServerLocale()
  })

  it("merender tampilan not found dengan elemen semantik dan tautan kembali ke /employees", async () => {
    const html = renderToStaticMarkup(await EmployeeNotFound())

    expect(html).toContain('data-testid="employee-not-found"')
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Pemberitahuan karyawan tidak ditemukan"')
    expect(html).toContain("Karyawan Tidak Ditemukan</h1>")
    expect(html).toContain('href="/employees"')
    expect(html).toContain("Kembali ke Daftar Karyawan")

    setTestServerLocale("en")
    const enHtml = renderToStaticMarkup(await EmployeeNotFound())
    expect(enHtml).toContain("Employee Not Found</h1>")
    expect(enHtml).toContain("Back to Employees")
  })

  it("memiliki konfigurasi metadata SEO dengan status noindex", async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe("Karyawan Tidak Ditemukan")
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
    })
  })
})
