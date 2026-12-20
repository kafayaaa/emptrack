import { NextResponse, type NextRequest } from "next/server"
import {
  AUTH_ACTIVITY_COOKIE_NAME,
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
  return (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch" ||
    request.headers.get("x-middleware-prefetch") === "1"
  )
}

function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(AUTH_TOKEN_COOKIE_NAME, "", buildAuthCookieOptions(0))
  response.cookies.set(AUTH_ACTIVITY_COOKIE_NAME, "", buildAuthCookieOptions(0))
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const token = request.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.value
  const rawActivity = request.cookies.get(AUTH_ACTIVITY_COOKIE_NAME)?.value
  const hasToken = Boolean(token && token.trim().length > 0)
  const hasAnyAuthCookie = hasToken || Boolean(rawActivity && rawActivity.trim().length > 0)
  const activityMeta = parseAuthActivityCookie(rawActivity)
  const nowMs = Date.now()

  if (pathname === "/login") {
    const reasonParam = request.nextUrl.searchParams.get("reason")
    // Saat diarahkan kembali karena sesi expired/idle/inactive, jangan redirect balik ke /dashboard
    // agar tidak terjadi redirect loop; bersihkan cookie stale lalu biarkan halaman /login tampil.
    if (isAuthExpiryReason(reasonParam)) {
      const response = NextResponse.next()
      if (hasAnyAuthCookie) {
        clearAuthCookies(response)
      }
      return response
    }

    if (hasToken) {
      if (activityMeta) {
        const expiryReason = getAuthSessionExpiryReason(activityMeta, nowMs)
        if (expiryReason) {
          const response = NextResponse.redirect(
            new URL(
              buildLoginUrl({
                reason: expiryReason,
                redirect: request.nextUrl.searchParams.get("redirect"),
              }),
              request.url,
            ),
          )
          clearAuthCookies(response)
          return response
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
    const currentPath = `${pathname}${search}`

    if (!hasToken) {
      const response = NextResponse.redirect(
        new URL(buildLoginUrl({ redirect: currentPath }), request.url),
      )
      if (hasAnyAuthCookie) {
        clearAuthCookies(response)
      }
      return response
    }

    if (activityMeta) {
      const expiryReason = getAuthSessionExpiryReason(activityMeta, nowMs)
      if (expiryReason) {
        const response = NextResponse.redirect(
          new URL(buildLoginUrl({ reason: expiryReason, redirect: currentPath }), request.url),
        )
        clearAuthCookies(response)
        return response
      }

      const response = NextResponse.next()
      if (!isPrefetchRequest(request)) {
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
