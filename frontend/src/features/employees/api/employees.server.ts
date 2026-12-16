import "server-only"
import { serverEnv } from "@/env.server"
import { getServerAuthToken } from "@/lib/auth-server"
import { fetchLaravelBackend } from "@/lib/bff-proxy"
import {
  employeeSchema,
  laravelCheckEmailSchema,
  laravelEmployeeItemSchema,
  type Employee,
} from "../schema/employee.schema"

/**
 * Server-only fetcher to retrieve employee details from Laravel API v1.
 */
export async function getEmployeeByIdServer(id: string): Promise<Employee | null> {
  if (!id || typeof id !== "string" || !id.trim()) {
    return null
  }

  const token = await getServerAuthToken()
  if (!token) {
    return null
  }

  try {
    const res = await fetchLaravelBackend(`/api/v1/employees/${encodeURIComponent(id.trim())}`, {
      token,
      revalidate: 60,
    })

    if (!res.ok) {
      return null
    }

    const upstreamJson: unknown = await res.json()
    const wrapped = laravelEmployeeItemSchema.safeParse(upstreamJson)
    if (wrapped.success) {
      return wrapped.data.data
    }

    const direct = employeeSchema.safeParse(upstreamJson)
    return direct.success ? direct.data : null
  } catch {
    return null
  }
}

/**
 * Memeriksa apakah email karyawan masih tersedia melalui Laravel GET /api/v1/employees/check-email.
 */
export async function isEmployeeEmailUniqueServer(
  email: string,
  excludeId?: string,
  tokenOverride?: string,
): Promise<boolean> {
  const normalizedEmail = email?.trim().toLowerCase()
  if (!normalizedEmail) {
    return false
  }

  const token = tokenOverride ?? (await getServerAuthToken())
  if (!token) {
    throw new Error("Sesi autentikasi tidak ditemukan saat memeriksa email.")
  }

  const upstream = new URL("/api/v1/employees/check-email", serverEnv.BACKEND_URL)
  upstream.searchParams.set("email", normalizedEmail)
  if (excludeId && excludeId.trim() !== "") {
    upstream.searchParams.set("excludeId", excludeId.trim())
  }

  const res = await fetchLaravelBackend(upstream, { token })

  if (!res.ok) {
    throw new Error(`Upstream error saat memeriksa email: HTTP ${res.status}`)
  }

  const parsed = laravelCheckEmailSchema.safeParse(await res.json())
  if (!parsed.success) {
    throw new Error("Format respons check-email backend tidak sesuai.")
  }

  return parsed.data.isUnique
}
