/**
 * A small fixed-window limiter: it counts attempts in the memory of one server
 * process. A restart or a second instance starts with empty counts, so this
 * slows password guessing but is not a hard limit. Use a shared store
 * (for example Mongo or Redis) when more than one server must agree.
 */
const hits = new Map<string, { count: number; resetAt: number }>()
const MAX_ENTRIES = 10_000

export interface Limit {
  max: number
  windowMs: number
}

export interface LimitResult {
  ok: boolean
  retryAfterSeconds: number
}

export function rateLimit(key: string, { max, windowMs }: Limit): LimitResult {
  const now = Date.now()

  if (hits.size > MAX_ENTRIES) {
    for (const [name, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(name)
    }
  }

  const entry = hits.get(key)

  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSeconds: 0 }
  }

  entry.count += 1

  if (entry.count > max) {
    return { ok: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) }
  }

  return { ok: true, retryAfterSeconds: 0 }
}

/** The caller's address as the hosting proxy reports it. Falls back to one shared bucket. */
export function clientIp(request: Request): string {
  const headers = request.headers
  const cf = headers.get('cf-connecting-ip')?.trim()
  if (cf) return cf

  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded

  const real = headers.get('x-real-ip')?.trim()
  if (real) return real

  return 'unknown'
}
