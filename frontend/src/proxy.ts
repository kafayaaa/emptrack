import { NextResponse, type NextRequest } from "next/server"
import { AUTH_TOKEN_COOKIE_NAME, sanitizeRedirectPath } from "@/lib/auth-cookie"

const PROTECTED_PATH_PREFIXES = ["/dashboard", "/employees", "/assets", "/approvals"] as const

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const token = request.cookies.get(AUTH_TOKEN_COOKIE_NAME)?.value
  const isAuthenticated = Boolean(token && token.trim().length > 0)

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("redirect", `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (pathname === "/login" && isAuthenticated) {
    const target = sanitizeRedirectPath(request.nextUrl.searchParams.get("redirect"), "/dashboard")
    return NextResponse.redirect(new URL(target, request.url))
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
