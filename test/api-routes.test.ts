import type { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The routes need a session. It is mocked so the tests check the route, not cookies.
const auth = vi.hoisted(() => ({
  currentUser: vi.fn(
    async (): Promise<{ id: string; email: string; createdAt: string } | null> => ({
      id: '507f1f77bcf86cd799439011',
      email: 'a@b.co',
      createdAt: '',
    }),
  ),
}))

vi.mock('@/lib/auth', () => ({ currentUser: auth.currentUser }))

import { GET as health } from '@/app/api/health/route'
import { POST as chat } from '@/app/api/chat/route'
import { POST as realtimeScan } from '@/app/api/realtime-scan/route'

// All keys are cleared so the result does not depend on the developer's shell.
const KEYS = ['GEMINI_API_KEY', 'GROQ_API_KEY', 'MONGODB_URI', 'WALMART_CONSUMER_ID', 'WALMART_PRIVATE_KEY']
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  auth.currentUser.mockResolvedValue({ id: '507f1f77bcf86cd799439011', email: 'a@b.co', createdAt: '' })
  for (const key of KEYS) {
    saved[key] = process.env[key]
    delete process.env[key]
  }
})

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = saved[key]
    }
  }
})

function post(body?: unknown): NextRequest {
  return new Request('http://localhost/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as unknown as NextRequest
}

describe('/api/health', () => {
  it('returns 200 and reports a degraded state without keys', async () => {
    const response = await health()

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.status).toBe('degraded')
    expect(body.providers.gemini).toContain('GEMINI_API_KEY')
    expect(body.models.chat).toMatch(/^openai\//)
    expect(body.models.vision).toMatch(/^gemini-/)
    expect(body.providers.groq).toContain('GROQ_API_KEY')
    expect(body.services.mongodb).toContain('MONGODB_URI')
  })

  it('reports healthy only when Gemini, Groq and MongoDB are set', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini'
    process.env.GROQ_API_KEY = 'test-groq'
    process.env.MONGODB_URI = 'mongodb://example.invalid/db'

    const response = await health()
    const body = await response.json()

    expect(body.status).toBe('healthy')
    expect(body.providers.gemini).toBe('configured')
    expect(body.providers.groq).toBe('configured')
    expect(body.services.mongodb).toBe('configured')
    expect(body.services.walmart).toContain('WALMART_CONSUMER_ID')
  })
})

describe('/api/chat', () => {
  it('returns a fallback reply instead of failing when no key is set', async () => {
    const response = await chat(post({ messages: [{ type: 'user', content: 'hello' }] }))

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.success).toBe(true)
    expect(body.fallback).toBe(true)
    expect(typeof body.message).toBe('string')
    expect(body.message.length).toBeGreaterThan(0)
  })

  it('answers 401 without a session', async () => {
    auth.currentUser.mockResolvedValueOnce(null)
    const response = await chat(post({ messages: [{ type: 'user', content: 'hello' }] }))

    expect(response.status).toBe(401)
  })

  it('rejects an empty message list before calling the model', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    const response = await chat(post({ messages: [] }))

    expect(response.status).toBe(400)
  })
})

describe('scanner routes', () => {
  it('realtime-scan answers 401 without a session', async () => {
    auth.currentUser.mockResolvedValueOnce(null)
    const response = await realtimeScan(post({ imageData: 'x' }))

    expect(response.status).toBe(401)
  })

  it('realtime-scan answers 503 when the key is missing', async () => {
    const response = await realtimeScan(post({ imageData: 'x' }))

    expect(response.status).toBe(503)
  })

  it('realtime-scan rejects a message that is not an image string', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    const response = await realtimeScan(post({ imageData: 42 }))

    expect(response.status).toBe(400)
  })
})
