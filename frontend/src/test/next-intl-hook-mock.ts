import idMessages from "../../messages/id.json"
import enMessages from "../../messages/en.json"
import { APP_TIME_ZONE, type Locale } from "@/i18n/config"

const TEST_MESSAGES = {
  id: idMessages,
  en: enMessages,
} as const

export function createTestNextIntlMockFromActual(
  actual: typeof import("next-intl"),
  locale: Locale = "id",
) {
  return {
    ...actual,
    useTranslations: (namespace?: string) =>
      actual.createTranslator({
        locale,
        messages: TEST_MESSAGES[locale],
        namespace: namespace as never,
        timeZone: APP_TIME_ZONE,
      }),
    useLocale: () => locale,
    useTimeZone: () => APP_TIME_ZONE,
    useMessages: () => TEST_MESSAGES[locale],
  }
}
