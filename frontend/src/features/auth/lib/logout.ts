import type { QueryClient } from "@tanstack/react-query"

/**
 * Menghentikan query/polling in-flight sebelum cache dibersihkan, lalu melakukan full
 * navigation ke /login agar Next.js tidak memicu router.refresh() tanpa cookie ke route
 * terproteksi (yang dapat mengarahkan user ke /login?reason=expired).
 */
export async function completeLogoutRedirect(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries()
  queryClient.clear()
  if (typeof window !== "undefined") {
    window.location.replace("/login")
  }
}

/**
 * Membatalkan query/polling yang masih berjalan sebelum memanggil endpoint logout,
 * sehingga respons in-flight tidak menulis ulang cookie aktivitas atau memicu 401 redirect.
 * Jika logoutAction gagal, cache tidak dihapus dan navigasi tidak dijalankan.
 */
export async function performLogoutRedirect(
  queryClient: QueryClient,
  logoutAction: () => Promise<unknown>,
): Promise<void> {
  await queryClient.cancelQueries()
  await logoutAction()
  queryClient.clear()
  if (typeof window !== "undefined") {
    window.location.replace("/login")
  }
}
