import { describe, it, expect } from "vitest"
import sitemap from "./sitemap"
import { env } from "@/lib/env"

describe("sitemap.xml metadata route", () => {
  it("hanya menyertakan route publik dan mengecualikan route terproteksi (EMPTRACK-189)", () => {
    const result = sitemap()
    const expectedBase = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")

    expect(Array.isArray(result)).toBe(true)
    expect(result).toHaveLength(1)

    // Entri root (home)
    const homeEntry = result.find((entry) => entry.url === expectedBase)
    expect(homeEntry).toBeDefined()
    expect(homeEntry?.priority).toBe(1.0)
    expect(homeEntry?.changeFrequency).toBe("daily")
    expect(homeEntry?.lastModified).toBeInstanceOf(Date)

    // Route terproteksi tidak boleh terdaftar di sitemap.xml
    const urls = result.map((entry) => entry.url)
    expect(urls).not.toContain(`${expectedBase}/dashboard`)
    expect(urls).not.toContain(`${expectedBase}/employees`)
    expect(urls).not.toContain(`${expectedBase}/employees/benchmark`)
    expect(urls).not.toContain(`${expectedBase}/assets`)
    expect(urls).not.toContain(`${expectedBase}/approvals`)
  })

  it("memastikan URL di sitemap tidak memiliki double-slash", () => {
    const result = sitemap()

    result.forEach((entry) => {
      // Pastikan tidak ada double slash setelah protokol (http:// atau https://)
      const pathPart = entry.url.replace(/^https?:\/\//, "")
      expect(pathPart).not.toContain("//")
    })
  })
})
