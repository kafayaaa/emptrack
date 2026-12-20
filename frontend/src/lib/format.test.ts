import { describe, expect, it } from "vitest"
import { formatCurrency, formatNumber } from "./format"

describe("format helpers", () => {
  it("formats numbers according to active locale", () => {
    expect(formatNumber(12500, "id")).toBe("12.500")
    expect(formatNumber(12500, "en")).toBe("12,500")
    expect(formatNumber(Number.NaN, "id")).toBe("-")
  })

  it("formats IDR currency according to active locale", () => {
    expect(formatCurrency(null)).toBe("-")
    expect(formatCurrency(undefined)).toBe("-")
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe("-")

    const idFormatted = formatCurrency(1500000, "id")
    const enFormatted = formatCurrency(1500000, "en")

    expect(idFormatted).toContain("1.500.000")
    expect(enFormatted).toContain("1,500,000")
    expect(idFormatted.toUpperCase()).toContain("RP")
    expect(enFormatted.toUpperCase()).toContain("IDR")
  })
})
