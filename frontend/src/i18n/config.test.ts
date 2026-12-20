import { describe, expect, it } from "vitest"
import {
  DEFAULT_LOCALE,
  getIntlLocaleTag,
  isLocale,
  readLocaleFromCookieString,
  resolveLocale,
} from "./config"

describe("i18n config helpers", () => {
  it("validates supported locales with isLocale", () => {
    expect(isLocale("id")).toBe(true)
    expect(isLocale("en")).toBe(true)
    expect(isLocale("fr")).toBe(false)
    expect(isLocale("")).toBe(false)
    expect(isLocale(null)).toBe(false)
    expect(isLocale(undefined)).toBe(false)
  })

  it("resolves invalid or missing values to default locale 'id'", () => {
    expect(DEFAULT_LOCALE).toBe("id")
    expect(resolveLocale("en")).toBe("en")
    expect(resolveLocale("id")).toBe("id")
    expect(resolveLocale("jp")).toBe("id")
    expect(resolveLocale(undefined)).toBe("id")
  })

  it("maps app locales to Intl BCP-47 tags", () => {
    expect(getIntlLocaleTag("id")).toBe("id-ID")
    expect(getIntlLocaleTag("en")).toBe("en-US")
  })

  it("parses NEXT_LOCALE from document cookie strings safely", () => {
    expect(readLocaleFromCookieString("")).toBe("id")
    expect(readLocaleFromCookieString("theme=dark; NEXT_LOCALE=en; foo=bar")).toBe("en")
    expect(readLocaleFromCookieString("NEXT_LOCALE=id")).toBe("id")
    expect(readLocaleFromCookieString("NEXT_LOCALE=invalid")).toBe("id")
    expect(readLocaleFromCookieString("other=1")).toBe("id")
  })
})
