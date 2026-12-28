import { NextResponse, type NextRequest } from "next/server"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
  AUTH_CACHE_CONTROL_HEADER,
  AUTH_TOKEN_COOKIE_NAME,
  buildAuthCookieOptions,
  buildLoginUrl,
  getAuthSessionExpiryReason,
  getRemainingAuthCookieMaxAgeSeconds,
  isAuthExpiryReason,
  parseAuthActivityCookie,
  sanitizeRedirectPath,
  serializeAuthActivityCookie,
} from "@/lib/auth-cookie"

const PROTECTED_PATH_PREFIXES = [
  "/dashboard",
  "/employees",
  "/assets",
  "/approvals",
  "/profile",
  "/notifications",
] as const

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

function isPrefetchRequest(request: NextRequest): boolean {
  const secPurpose = request.headers.get("sec-purpose")?.toLowerCase() ?? ""
  return (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("next-router-segment-prefetch") !== null ||
    request.headers.get("purpose") === "prefetch" ||
    secPurpose.includes("prefetch") ||
    request.headers.get("x-middleware-prefetch") === "1"
  )
}

// Dengan skipProxyUrlNormalize: true, parameter internal `_rsc` tetap ada di nextUrl.
// Buang `_rsc` sebelum membentuk query `redirect=` agar URL /login tetap bersih.
function getCleanCurrentPath(nextUrl: NextRequest["nextUrl"]): string {
  const params = new URLSearchParams(nextUrl.searchParams)
  params.delete("_rsc")
  const query = params.toString()
  return query ? `${nextUrl.pathname}?${query}` : nextUrl.pathname
}

function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, "", buildAuthCookieOptions(0))
  response.cookies.set(AUTH_ACTIVITY_COOKIE_NAME, "", buildAuthCookieOptions(0))
}

function buildAuthRedirectResponse(
  targetUrl: URL,
  { shouldClearCookies }: { shouldClearCookies: boolean },
): NextResponse {
  const response = NextResponse.redirect(targetUrl)
  response.headers.set("Cache-Control", AUTH_CACHE_CONTROL_HEADER)
  if (shouldClearCookies) {
    clearAuthCookies(response)
  }
  return response
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPrefetch = isPrefetchRequest(request)
  const token = request.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.value
  const rawActivity = request.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.value
  const hasToken = Boolean(token && token.trim().length > 0)
  const hasAnyAuthCookie = hasToken || Boolean(rawActivity && rawActivity.trim().length > 0)
  const activityMeta = parseAuthActivityCookie(rawActivity)
  const nowMs = Date.now()

  if (pathname === "/login") {
    const reasonParam = request.nextUrl.searchParams.get("reason")
    // Saat diarahkan kembali karena sesi expired/idle/inactive, jangan redirect balik ke /dashboard
    // agar tidak terjadi redirect loop; bersihkan cookie stale hanya pada non-prefetch request agar
    // follow-up redirect dari background prefetch tidak menghapus alasan ?reason=idle lebih dulu.
    if (isAuthExpiryReason(reasonParam)) {
      const response = NextResponse.next()
      response.headers.set("Cache-Control", AUTH_CACHE_CONTROL_HEADER)
      if (hasAnyAuthCookie && !isPrefetch) {
        clearAuthCookies(response)
      }
      return response
    }

    if (hasToken) {
      if (activityMeta) {
        const expiryReason = getAuthSessionExpiryReason(activityMeta, nowMs)
        if (expiryReason) {
          return buildAuthRedirectResponse(
            new URL(
              buildLoginUrl({
                reason: expiryReason,
                redirect: request.nextUrl.searchParams.get("redirect"),
              }),
              request.url,
            ),
            { shouldClearCookies: !isPrefetch },
          )
        }
      }

      const target = sanitizeRedirectPath(
        request.nextUrl.searchParams.get("redirect"),
        "/dashboard",
      )
      return NextResponse.redirect(new URL(target, request.url))
    }

    return NextResponse.next()
  }

  if (isProtectedPath(pathname)) {
    const currentPath = getCleanCurrentPath(request.nextUrl)

    if (!hasToken) {
      return buildAuthRedirectResponse(
        new URL(buildLoginUrl({ redirect: currentPath }), request.url),
        { shouldClearCookies: hasAnyAuthCookie && !isPrefetch },
      )
    }

    if (activityMeta) {
      const expiryReason = getAuthSessionExpiryReason(activityMeta, nowMs)
      if (expiryReason) {
        return buildAuthRedirectResponse(
          new URL(buildLoginUrl({ reason: expiryReason, redirect: currentPath }), request.url),
          { shouldClearCookies: !isPrefetch },
        )
      }

      const response = NextResponse.next()
      if (!isPrefetch) {
        const remainingMaxAge = getRemainingAuthCookieMaxAgeSeconds(activityMeta, nowMs)
        response.cookies.set(
          AUTH_ACTIVITY_COOKIE_NAME,
          serializeAuthActivityCookie({ ...activityMeta, lastActivityAt: nowMs }),
          buildAuthCookieOptions(remainingMaxAge),
        )
      }
      return response
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match semua path KECUALI yang diawali dengan:
     * - api (route handler)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico
     */
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
  ],
}
