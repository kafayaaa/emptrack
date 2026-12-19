import { MutationCache, QueryCache, QueryClient, isServer } from "@tanstack/react-query"
import { ApiError } from "@/lib/api-client"
import { buildLoginUrl, resolveAuthExpiryReasonFromMessage } from "@/lib/auth-cookie"

let isRedirectingToLogin = false

export function resetAuthRedirectState(): void {
  isRedirectingToLogin = false
}

/**
 * Jangan retry error 4xx (termasuk 401/403/404/422) karena mengulang request yang sama
 * tidak akan memperbaiki kesalahan autentikasi, otorisasi, atau input.
 */
export function shouldRetryRequest(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 1
}

export function handleUnauthorizedClientError(error: unknown, queryClient?: QueryClient): void {
  // Gunakan pengecekan runtime `typeof window` agar aman di SSR dan tetap akurat saat window di-stub di unit test.
  if (typeof window === "undefined") {
    return
  }

  if (!(error instanceof ApiError) || error.status !== 401) {
    return
  }

  // Bersihkan seluruh cache segera agar data akun sebelumnya tidak pernah bocor ke layar berikutnya.
  queryClient?.clear()

  const { pathname, search } = window.location
  if (pathname === "/login" || isRedirectingToLogin) {
    return
  }

  isRedirectingToLogin = true
  const reason = resolveAuthExpiryReasonFromMessage(error.message)
  const loginUrl = buildLoginUrl({
    reason,
    redirect: `${pathname}${search}`,
  })
  window.location.assign(loginUrl)
}

export function makeQueryClient() {
  const clientRef: { current?: QueryClient } = {}

  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        handleUnauthorizedClientError(error, clientRef.current)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        handleUnauthorizedClientError(error, clientRef.current)
      },
    }),
    defaultOptions: {
      queries: {
        // Data dianggap "segar" selama 60 detik. Selama itu, kembali ke page-1
        // langsung dari cache TANPA request ke server.
        staleTime: 60 * 1000,

        // Data yang tidak dipakai komponen manapun dibuang dari memori setelah 10 menit.
        // Batas ini penting untuk dataset besar agar memori browser tidak membengkak.
        gcTime: 10 * 60 * 1000,

        // Jangan refetch tiap user pindah tab. Untuk tabel puluhan ribu data,
        // refetch otomatis itu mahal. Refresh dilakukan lewat tombol atau invalidate setelah mutasi.
        refetchOnWindowFocus: false,

        // Retry 1 kali saja untuk error transient (5xx/jaringan); matikan retry untuk 4xx.
        retry: shouldRetryRequest,
      },
    },
  })

  clientRef.current = queryClient
  return queryClient
}

// Client singleton khusus browser.
let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  // Di server: SELALU buat client baru per request. Kalau dibagi antar request,
  // cache satu user bisa bocor ke user lain (masalah keamanan).
  if (isServer) return makeQueryClient()

  // Di browser: pakai satu instance saja. Kalau dibuat ulang tiap render,
  // cache hilang (terutama saat React suspend di render pertama).
  if (!browserQueryClient) browserQueryClient = makeQueryClient()
  return browserQueryClient
}
