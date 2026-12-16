import { afterEach, describe, expect, it, vi } from 'vitest'
import { clientIp, rateLimit } from '@/lib/rate-limit'

afterEach(() => {
  vi.useRealTimers()
})

describe('rateLimit', () => {
  it('allows calls up to the limit and blocks the next one', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    const options = { max: 3, windowMs: 60_000 }

    expect(rateLimit('test-block', options)).toEqual({ ok: true, retryAfterSeconds: 0 })
    expect(rateLimit('test-block', options)).toEqual({ ok: true, retryAfterSeconds: 0 })
    expect(rateLimit('test-block', options)).toEqual({ ok: true, retryAfterSeconds: 0 })
    expect(rateLimit('test-block', options)).toEqual({ ok: false, retryAfterSeconds: 60 })
  })

  it('starts a fresh window when the time passes', () => {
    vi.useFakeTimers()
    vi.setSystemTime(2_000_000)
    const options = { max: 1, windowMs: 10_000 }

    expect(rateLimit('test-window', options).ok).toBe(true)
    expect(rateLimit('test-window', options).ok).toBe(false)

    vi.setSystemTime(2_010_000)

    expect(rateLimit('test-window', options).ok).toBe(true)
  })

  it('counts each key on its own', () => {
    const options = { max: 1, windowMs: 60_000 }

    expect(rateLimit('test-key-a', options).ok).toBe(true)
    expect(rateLimit('test-key-b', options).ok).toBe(true)
    expect(rateLimit('test-key-a', options).ok).toBe(false)
  })

  it('reports the seconds left in the window', () => {
    vi.useFakeTimers()
    vi.setSystemTime(3_000_000)
    const options = { max: 1, windowMs: 60_000 }

    rateLimit('test-retry', options)
    vi.setSystemTime(3_015_500)

    expect(rateLimit('test-retry', options)).toEqual({ ok: false, retryAfterSeconds: 45 })
  })
})

describe('clientIp', () => {
  function request(headers: Record<string, string>): Request {
    return new Request('http://localhost/api', { headers })
  }

  it('prefers the Cloudflare address', () => {
    const ip = clientIp(
      request({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2', 'x-real-ip': '3.3.3.3' }),
    )
    expect(ip).toBe('1.1.1.1')
  })

  it('uses the first forwarded address when there is no Cloudflare header', () => {
    expect(clientIp(request({ 'x-forwarded-for': '2.2.2.2, 10.0.0.1' }))).toBe('2.2.2.2')
  })

  it('falls back to x-real-ip, then to one shared bucket', () => {
    expect(clientIp(request({ 'x-real-ip': '3.3.3.3' }))).toBe('3.3.3.3')
    expect(clientIp(request({}))).toBe('unknown')
  })
})
