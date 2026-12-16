import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import { POST as chat } from '@/app/api/chat/route'

const KEYS = ['GEMINI_API_KEY', 'GROQ_API_KEY']
const saved: Record<string, string | undefined> = {}
let ipCounter = 0

function nextIp(): string {
  ipCounter += 1
  return `10.1.0.${ipCounter}`
}

function post(body: unknown, ip: string = nextIp()): NextRequest {
  return new NextRequest('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const userMessage = (content: string) => ({ type: 'user', content })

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

describe('/api/chat request checks', () => {
  it('answers 401 without a session', async () => {
    auth.currentUser.mockResolvedValueOnce(null)
    const response = await chat(post({ messages: [userMessage('hello')] }))

    expect(response.status).toBe(401)
  })

  it('answers 400 for a body that is not JSON', async () => {
    const response = await chat(post('{not json'))
    const body = await response.json()

    expect(response.status).toBe(400)
    expect(body.error).toContain('valid JSON')
  })

  it('answers 400 for an empty or missing list', async () => {
    expect((await chat(post({ messages: [] }))).status).toBe(400)
    expect((await chat(post({}))).status).toBe(400)
    expect((await chat(post([]))).status).toBe(400)
  })

  it('rejects more than 20 messages', async () => {
    const messages = Array.from({ length: 21 }, () => userMessage('hi'))
    const response = await chat(post({ messages }))

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('20')
  })

  it('rejects a long message, including earlier turns', async () => {
    const lastLong = await chat(post({ messages: [userMessage('x'.repeat(4001))] }))
    expect(lastLong.status).toBe(400)

    const earlierLong = await chat(post({ messages: [userMessage('x'.repeat(4001)), userMessage('hi')] }))
    expect(earlierLong.status).toBe(400)
  })

  it('rejects a conversation that is too long overall', async () => {
    const big = 'x'.repeat(3900)
    const messages = [
      { type: 'bot', content: big },
      { type: 'user', content: big },
      { type: 'bot', content: big },
      { type: 'user', content: big },
    ]
    const response = await chat(post({ messages }))

    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('too long')
  })

  it('requires user and bot types with text content', async () => {
    expect((await chat(post({ messages: [{ type: 'admin', content: 'hi' }] }))).status).toBe(400)
    expect((await chat(post({ messages: [{ type: 'user', content: 42 }] }))).status).toBe(400)
    expect((await chat(post({ messages: ['hello'] }))).status).toBe(400)
  })

  it('requires a non-empty user message at the end', async () => {
    const botLast = await chat(post({ messages: [userMessage('hi'), { type: 'bot', content: 'hello' }] }))
    expect(botLast.status).toBe(400)

    const blank = await chat(post({ messages: [userMessage('   ')] }))
    expect(blank.status).toBe(400)
    expect((await blank.json()).error).toBe('Type a message first')
  })

  it('returns a labelled canned reply when no AI key is set', async () => {
    const response = await chat(post({ messages: [userMessage('hello')] }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.fallback).toBe(true)
    expect(body.error).toBe('API key not configured')
    expect(typeof body.message).toBe('string')
  })

  it('limits one user to 20 messages per minute', async () => {
    const ip = '10.9.9.9'
    for (let index = 0; index < 20; index += 1) {
      const response = await chat(post({ messages: [userMessage('hi')] }, ip))
      expect(response.status).toBe(200)
    }

    const blocked = await chat(post({ messages: [userMessage('hi')] }, ip))
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})
