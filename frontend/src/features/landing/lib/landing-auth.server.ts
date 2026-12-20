import "server-only"
import { getAuthSessionExpiryReason, parseAuthActivityCookie } from "@/lib/auth-cookie"
import { getServerAuthActivityCookie, getServerAuthToken } from "@/lib/auth-server"

/**
 * Mengecek apakah pengunjung halaman publik (/) memiliki cookie sesi yang masih valid
 * secara lokal (token tersedia dan cookie aktivitas belum melewati absolute/idle timeout),
 * tanpa melakukan request upstream ke backend agar render halaman publik tetap cepat & tahan gangguan.
 * Validasi akhir ke Laravel tetap dilakukan saat pengguna membuka route terproteksi (/dashboard, dst.).
 */
export async function isLandingAuthenticated(nowMs = Date.now()): Promise<boolean> {
  const token = await getServerAuthToken()
  if (!token) {
    return false
  }

  const rawActivity = await getServerAuthActivityCookie()
  const activityMeta = parseAuthActivityCookie(rawActivity)
  if (activityMeta && getAuthSessionExpiryReason(activityMeta, nowMs) !== null) {
    return false
  }

  return true
}
