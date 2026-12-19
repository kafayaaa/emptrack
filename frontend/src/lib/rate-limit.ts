import "server-only"

interface RateLimitBucket {
  count: number
  resetAtMs: number
}

export interface RateLimitOptions {
  limit: number
  windowMs: number
  nowMs?: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

const MAX_STORE_ENTRIES = 10_000
const rateLimitStore = new Map<string, RateLimitBucket>()

function pruneExpired(nowMs: number): void {
  for (const [key, bucket] of rateLimitStore) {
    if (nowMs >= bucket.resetAtMs) {
      rateLimitStore.delete(key)
    }
  }
}

/**
 * Rate limiter in-memory untuk layer BFF Next.js.
 * Pada deployment multi-instance, limiter ini bertindak sebagai defense-in-depth
 * per instance di depan rate limiter Redis Laravel.
 */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const nowMs = options.nowMs ?? Date.now()
  const existing = rateLimitStore.get(key)

  if (!existing || nowMs >= existing.resetAtMs) {
    if (!existing && rateLimitStore.size >= MAX_STORE_ENTRIES) {
      pruneExpired(nowMs)
      if (rateLimitStore.size >= MAX_STORE_ENTRIES) {
        const oldestKey = rateLimitStore.keys().next().value
        if (oldestKey !== undefined) {
          rateLimitStore.delete(oldestKey)
        }
      }
    }

    const bucket: RateLimitBucket = {
      count: 1,
      resetAtMs: nowMs + options.windowMs,
    }
    rateLimitStore.set(key, bucket)

    return {
      allowed: true,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSeconds: Math.max(1, Math.ceil(options.windowMs / 1000)),
    }
  }

  existing.count += 1
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000))

  if (existing.count > options.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, options.limit - existing.count),
    retryAfterSeconds,
  }
}

export function resetRateLimitStore(): void {
  rateLimitStore.clear()
}
