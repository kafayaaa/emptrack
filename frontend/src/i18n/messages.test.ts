import { describe, expect, it } from "vitest"
import idMessages from "../../messages/id.json"
import enMessages from "../../messages/en.json"

const REQUIRED_NAMESPACES = [
  "common",
  "nav",
  "landing",
  "auth",
  "dashboard",
  "employees",
  "assets",
  "approvals",
  "masterData",
  "users",
  "profile",
  "notifications",
  "validation",
  "errors",
] as const

const PLACEHOLDER_REGEX = /\{([a-zA-Z0-9_]+)\}/g

function collectLeaves(value: unknown, prefix = ""): Map<string, string> {
  const map = new Map<string, string>()

  if (typeof value === "string") {
    map.set(prefix, value)
    return map
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const nextPrefix = `${prefix}[${index}]`
      for (const [k, v] of collectLeaves(item, nextPrefix)) {
        map.set(k, v)
      }
    })
    return map
  }

  if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key
      for (const [k, v] of collectLeaves(nested, nextPrefix)) {
        map.set(k, v)
      }
    }
  }

  return map
}

function extractPlaceholders(text: string): string[] {
  const found = new Set<string>()
  for (const match of text.matchAll(PLACEHOLDER_REGEX)) {
    if (match[1]) {
      found.add(match[1])
    }
  }
  return Array.from(found).sort()
}

describe("i18n message catalogs symmetry", () => {
  it("contains all required namespaces in both id.json and en.json", () => {
    for (const ns of REQUIRED_NAMESPACES) {
      expect(idMessages, `id.json missing namespace "${ns}"`).toHaveProperty(ns)
      expect(enMessages, `en.json missing namespace "${ns}"`).toHaveProperty(ns)
    }
  })

  it("has identical nested key structure and array lengths between id.json and en.json", () => {
    const idLeaves = collectLeaves(idMessages)
    const enLeaves = collectLeaves(enMessages)

    const idKeys = Array.from(idLeaves.keys()).sort()
    const enKeys = Array.from(enLeaves.keys()).sort()

    const missingInEn = idKeys.filter((key) => !enLeaves.has(key))
    const missingInId = enKeys.filter((key) => !idLeaves.has(key))

    expect(
      missingInEn,
      `Keys present in id.json but missing in en.json: ${missingInEn.join(", ")}`,
    ).toEqual([])
    expect(
      missingInId,
      `Keys present in en.json but missing in id.json: ${missingInId.join(", ")}`,
    ).toEqual([])
  })

  it("contains no empty translation strings in either locale", () => {
    const emptyId = Array.from(collectLeaves(idMessages).entries())
      .filter(([, value]) => value.trim().length === 0)
      .map(([key]) => key)
    const emptyEn = Array.from(collectLeaves(enMessages).entries())
      .filter(([, value]) => value.trim().length === 0)
      .map(([key]) => key)

    expect(emptyId).toEqual([])
    expect(emptyEn).toEqual([])
  })

  it("uses identical ICU placeholder variables across id.json and en.json", () => {
    const idLeaves = collectLeaves(idMessages)
    const enLeaves = collectLeaves(enMessages)

    const mismatches: string[] = []

    for (const [key, idValue] of idLeaves.entries()) {
      const enValue = enLeaves.get(key)
      if (enValue === undefined) continue

      const idVars = extractPlaceholders(idValue)
      const enVars = extractPlaceholders(enValue)

      if (idVars.join(",") !== enVars.join(",")) {
        mismatches.push(`${key}: id={${idVars.join(",")}} vs en={${enVars.join(",")}}`)
      }
    }

    expect(mismatches, `Placeholder mismatches:\n${mismatches.join("\n")}`).toEqual([])
  })
})
