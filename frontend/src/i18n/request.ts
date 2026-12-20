import { cookies } from "next/headers"
import { getRequestConfig } from "next-intl/server"
import { APP_TIME_ZONE, LOCALE_COOKIE_NAME, resolveLocale } from "./config"
import { loadMessages } from "./messages"

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value)
  const messages = await loadMessages(locale)

  return {
    locale,
    messages,
    timeZone: APP_TIME_ZONE,
  }
})
