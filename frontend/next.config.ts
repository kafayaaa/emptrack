import type { NextConfig } from "next"
import bundleAnalyzer from "@next/bundle-analyzer"
import createNextIntlPlugin from "next-intl/plugin"

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})

/**
 * Content Security Policy (CSP) dasar untuk aplikasi EmpTrack.
 * 'unsafe-eval' hanya diizinkan saat development (Turbopack/HMR) dan dihapus pada produksi.
 */
export function buildContentSecurityPolicy(
  isDevelopment = process.env.NODE_ENV === "development",
): string {
  const scriptSrc = isDevelopment
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'"

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ")
}

export const contentSecurityPolicy = buildContentSecurityPolicy()

export const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" }, // cegah MIME type sniffing
  { key: "X-Frame-Options", value: "DENY" }, // cegah clickjacking via iframe
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // batasi kebocoran referrer
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  }, // nonaktifkan browser API yang tidak diperlukan
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  }, // paksa HTTPS selama 2 tahun + subdomains
  { key: "X-DNS-Prefetch-Control", value: "on" }, // optimasi prefetch DNS
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" }, // isolasi browsing context
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" }, // batasi pemuatan resource dari origin lain
]

export const nextConfig: NextConfig = {
  poweredByHeader: false, // sembunyikan header "X-Powered-By: Next.js"
  // Biarkan proxy.ts membaca header internal RSC/prefetch (next-router-prefetch,
  // next-router-segment-prefetch) dan query `_rsc` agar background prefetch tidak
  // menghapus auth cookies atau menggeser idle timeout sebelum navigasi utama.
  skipProxyUrlNormalize: true,
  async headers() {
    // Terapkan ke semua route.
    return [{ source: "/(.*)", headers: securityHeaders }]
  },
}

export default withBundleAnalyzer(withNextIntl(nextConfig))
