import "server-only"
import { cache } from "react"
import { serverEnv } from "@/env.server"
import { resolveAuthExpiryReasonFromMessage } from "@/lib/auth-cookie"
import {
  ServerAuthError,
  ServerUpstreamError,
  extractUpstreamError,
  getServerAuthToken,
  isAbortOrTimeoutError,
} from "@/lib/auth-server"
import { fetchLaravelBackend } from "@/lib/bff-proxy"
import {
  employeeSchema,
  laravelCheckEmailSchema,
  laravelEmployeeItemSchema,
  type Employee,
} from "../schema/employee.schema"

const fetchEmployeeByIdCached = cache(async (normalizedId: string): Promise<Employee | null> => {
  const token = await getServerAuthToken()
  if (!token) {
    throw new ServerAuthError("expired")
  }

  let res: Response
  try {
    res = await fetchLaravelBackend(`/api/v1/employees/${encodeURIComponent(normalizedId)}`, {
      token,
    })
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons.")
    }
    throw new ServerUpstreamError(502, "UPSTREAM_UNREACHABLE", "Backend tidak dapat dihubungi.")
  }

  if (res.status === 401) {
    const err = await extractUpstreamError(res, "Sesi autentikasi telah berakhir.")
    throw new ServerAuthError(resolveAuthExpiryReasonFromMessage(err.message), err.message)
  }

  if (res.status === 404) {
    return null
  }

  if (!res.ok) {
    const err = await extractUpstreamError(res, "Gagal memuat detail karyawan dari backend.")
    throw new ServerUpstreamError(
      res.status >= 500 ? 502 : err.status,
      res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
      res.status >= 500 ? "Gagal memuat detail karyawan dari backend." : err.message,
      err.details,
    )
  }

  const upstreamJson: unknown = await res.json()
  const wrapped = laravelEmployeeItemSchema.safeParse(upstreamJson)
  if (wrapped.success) {
    return wrapped.data.data
  }

  const direct = employeeSchema.safeParse(upstreamJson)
  if (direct.success) {
    return direct.data
  }

  throw new ServerUpstreamError(
    502,
    "UPSTREAM_INVALID",
    "Format data karyawan dari backend tidak sesuai.",
  )
})

/**
 * Server-only fetcher to retrieve employee details from Laravel API v1.
 * Dibungkus React.cache() untuk deduplikasi generateMetadata dan page dalam satu request SSR.
 */
export async function getEmployeeByIdServer(id: string): Promise<Employee | null> {
  if (!id || typeof id !== "string" || !id.trim()) {
    return null
  }

  return fetchEmployeeByIdCached(id.trim())
}

/**
 * Memeriksa apakah email karyawan masih tersedia melalui Laravel GET /api/v1/employees/check-email.
 */
export async function isEmployeeEmailUniqueServer(
  email: string,
  excludeId?: string,
  tokenOverride?: string,
  clientIp?: string | null,
): Promise<boolean> {
  const normalizedEmail = email?.trim().toLowerCase()
  if (!normalizedEmail) {
    return false
  }

  const token = tokenOverride ?? (await getServerAuthToken())
  if (!token) {
    throw new ServerAuthError("expired", "Sesi autentikasi tidak ditemukan saat memeriksa email.")
  }

  const upstream = new URL("/api/v1/employees/check-email", serverEnv.BACKEND_URL)
  upstream.searchParams.set("email", normalizedEmail)
  if (excludeId && excludeId.trim() !== "") {
    upstream.searchParams.set("excludeId", excludeId.trim())
  }

  let res: Response
  try {
    res = await fetchLaravelBackend(upstream, { token, clientIp })
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new ServerUpstreamError(504, "UPSTREAM_TIMEOUT", "Backend terlalu lama merespons.")
    }
    throw new ServerUpstreamError(502, "UPSTREAM_UNREACHABLE", "Backend tidak dapat dihubungi.")
  }

  if (res.status === 401) {
    const err = await extractUpstreamError(res, "Sesi autentikasi telah berakhir.")
    throw new ServerAuthError(resolveAuthExpiryReasonFromMessage(err.message), err.message)
  }

  if (!res.ok) {
    const err = await extractUpstreamError(
      res,
      `Upstream error saat memeriksa email: HTTP ${res.status}`,
    )
    throw new ServerUpstreamError(
      res.status >= 500 ? 502 : err.status,
      res.status >= 500 ? "UPSTREAM_ERROR" : err.code,
      res.status >= 500 ? `Upstream error saat memeriksa email: HTTP ${res.status}` : err.message,
      err.details,
    )
  }

  const parsed = laravelCheckEmailSchema.safeParse(await res.json())
  if (!parsed.success) {
    throw new ServerUpstreamError(
      502,
      "UPSTREAM_INVALID",
      "Format respons check-email backend tidak sesuai.",
    )
  }

  return parsed.data.isUnique
}
