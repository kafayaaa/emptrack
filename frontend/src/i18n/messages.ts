import type idMessages from "../../messages/id.json"
import type { Locale } from "./config"

export type AppMessages = typeof idMessages

const messageCache = new Map<Locale, AppMessages>()

export async function loadMessages(locale: Locale): Promise<AppMessages> {
  const cached = messageCache.get(locale)
  if (cached) {
    return cached
  }

  const loaded =
    locale === "en"
      ? (await import("../../messages/en.json")).default
      : (await import("../../messages/id.json")).default

  messageCache.set(locale, loaded)
  return loaded
}
