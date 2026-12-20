import { DEFAULT_LOCALE, getIntlLocaleTag, type Locale } from "@/i18n/config"

/**
 * Format angka menggunakan pemisah ribuan dan desimal sesuai locale aktif.
 */
export function formatNumber(
  value: number,
  locale: Locale = DEFAULT_LOCALE,
  options?: Intl.NumberFormatOptions,
): string {
  if (!Number.isFinite(value)) return "-"
  return new Intl.NumberFormat(getIntlLocaleTag(locale), options).format(value)
}

/**
 * Format nilai mata uang IDR menggunakan format angka sesuai locale aktif.
 */
export function formatCurrency(amount?: number | null, locale: Locale = DEFAULT_LOCALE): string {
  if (amount == null || !Number.isFinite(amount)) {
    return "-"
  }
  return new Intl.NumberFormat(getIntlLocaleTag(locale), {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount)
}
