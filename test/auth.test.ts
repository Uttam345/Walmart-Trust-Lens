import type { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { credentialsSchema, hashPassword, normalizeEmail, verifyPassword } from '@/lib/auth'
import { getDb } from '@/lib/mongo'
import { POST as signup } from '@/app/api/auth/signup/route'

const KEY = 'MONGODB_URI'
let saved: string | undefined

beforeEach(() => {
  saved = process.env[KEY]
  delete process.env[KEY]
})

afterEach(() => {
  if (saved === undefined) {
    delete process.env[KEY]
  } else {
    process.env[KEY] = saved
  }
})

function post(body: unknown): NextRequest {
  return new Request('http://localhost/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }) as unknown as NextRequest
}

describe('passwords', () => {
  it('stores a hash that checks the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse battery')

    expect(hash).not.toContain('correct horse battery')
    expect(await verifyPassword('correct horse battery', hash)).toBe(true)
    expect(await verifyPassword('wrong password', hash)).toBe(false)
  })
})

describe('credentialsSchema', () => {
  it('accepts a normal email and an 8 character password', () => {
    expect(credentialsSchema.safeParse({ email: 'a@b.co', password: '12345678' }).success).toBe(true)
  })

  it('rejects a short password and a malformed email', () => {
    expect(credentialsSchema.safeParse({ email: 'a@b.co', password: 'short' }).success).toBe(false)
    expect(credentialsSchema.safeParse({ email: 'not-an-email', password: '12345678' }).success).toBe(false)
  })

  it('lowercases the email for storage', () => {
    expect(normalizeEmail('  Shopper@Example.COM ')).toBe('shopper@example.com')
  })
})

describe('database guard', () => {
  it('getDb refuses to connect without MONGODB_URI', async () => {
    await expect(getDb()).rejects.toThrow(/MONGODB_URI/)
  })

  it('signup answers 503 instead of crashing when the database is not set', async () => {
    const response = await signup(post({ email: 'a@b.co', password: '12345678' }))

    expect(response.status).toBe(503)
  })
})
