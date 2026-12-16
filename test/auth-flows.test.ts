import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// An in-memory database with just the calls the auth code makes.
const fake = vi.hoisted(() => {
  type Row = Record<string, unknown>

  const state = {
    users: [] as Row[],
    sessions: [] as Row[],
    nextId: 1,
    configured: true,
    cookie: undefined as string | undefined,
  }

  const matches = (row: Row, query: Row) =>
    Object.entries(query).every(([key, value]) => String(row[key]) === String(value))

  const db = {
    collection(name: 'users' | 'sessions') {
      const rows = state[name]
      return {
        findOne: async (query: Row) => rows.find((row) => matches(row, query)) ?? null,
        insertOne: async (doc: Row) => {
          if (name === 'users' && rows.some((row) => row.email === doc.email)) {
            throw Object.assign(new Error('duplicate key'), { code: 11000 })
          }
          const _id = `${name}-${state.nextId++}`
          rows.push({ _id, ...doc })
          return { insertedId: _id }
        },
        deleteOne: async (query: Row) => {
          const index = rows.findIndex((row) => matches(row, query))
          if (index >= 0) rows.splice(index, 1)
          return { deletedCount: index >= 0 ? 1 : 0 }
        },
      }
    },
  }

  return { state, db }
})

vi.mock('@/lib/mongo', () => ({
  isMongoConfigured: () => fake.state.configured,
  getDb: async () => fake.db,
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'trustlens_session' && fake.state.cookie
        ? { name, value: fake.state.cookie }
        : undefined,
  }),
}))

import { POST as signup } from '@/app/api/auth/signup/route'
import { POST as signin } from '@/app/api/auth/signin/route'
import { POST as signout } from '@/app/api/auth/signout/route'
import { GET as me } from '@/app/api/auth/me/route'

const PASSWORD = 'correct horse battery'

let ipCounter = 0
function nextIp(): string {
  ipCounter += 1
  return `10.4.0.${ipCounter}`
}

let emailCounter = 0
function nextEmail(): string {
  emailCounter += 1
  return `shopper${emailCounter}@example.com`
}

function post(path: string, body: unknown, ip: string = nextIp()): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function cookieToken(response: Response): string {
  const header = response.headers.get('set-cookie') ?? ''
  return /trustlens_session=([^;]*)/.exec(header)?.[1] ?? ''
}

beforeEach(() => {
  fake.state.users = []
  fake.state.sessions = []
  fake.state.nextId = 1
  fake.state.configured = true
  fake.state.cookie = undefined
})

describe('sign up and sign in', () => {
  it('creates an account with a hashed password and an httpOnly session cookie', async () => {
    const response = await signup(
      post('/api/auth/signup', { email: '  Shopper@Example.COM ', password: PASSWORD }),
    )
    const body = await response.json()
    const token = cookieToken(response)
    const setCookie = response.headers.get('set-cookie') ?? ''

    expect(response.status).toBe(201)
    expect(body.user.email).toBe('shopper@example.com')
    expect(token.length).toBeGreaterThan(20)
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=lax')
    expect(setCookie).toContain('Path=/')

    expect(fake.state.users).toHaveLength(1)
    expect(fake.state.users[0].email).toBe('shopper@example.com')
    expect(fake.state.users[0].passwordHash).not.toContain(PASSWORD)
    expect(fake.state.users[0].passwordHash).toMatch(/^\$2[aby]\$12\$/)

    // Only the hash of the token is stored.
    expect(fake.state.sessions).toHaveLength(1)
    expect(fake.state.sessions[0].tokenHash).not.toBe(token)
    expect(fake.state.sessions[0].tokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect(String(fake.state.sessions[0].userId)).toBe(String(fake.state.users[0]._id))
  })

  it('rejects a second account with the same email in another case', async () => {
    const email = nextEmail()
    await signup(post('/api/auth/signup', { email, password: PASSWORD }))
    const response = await signup(post('/api/auth/signup', { email: email.toUpperCase(), password: PASSWORD }))

    expect(response.status).toBe(409)
    expect(fake.state.users).toHaveLength(1)
  })

  it('answers 400 for bad input and malformed JSON', async () => {
    expect((await signup(post('/api/auth/signup', { email: 'not-an-email', password: PASSWORD }))).status).toBe(400)
    expect((await signup(post('/api/auth/signup', { email: nextEmail(), password: 'short' }))).status).toBe(400)
    expect((await signup(post('/api/auth/signup', '{not json'))).status).toBe(400)
    expect((await signin(post('/api/auth/signin', '{not json'))).status).toBe(400)
    expect(fake.state.users).toHaveLength(0)
  })

  it('gives the same reply for a wrong password and an unknown email', async () => {
    const email = nextEmail()
    await signup(post('/api/auth/signup', { email, password: PASSWORD }))

    const wrongPassword = await signin(post('/api/auth/signin', { email, password: 'wrong password' }))
    const unknownEmail = await signin(
      post('/api/auth/signin', { email: nextEmail(), password: PASSWORD }),
    )

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect((await wrongPassword.json()).error).toBe('Email or password is not correct')
    expect((await unknownEmail.json()).error).toBe('Email or password is not correct')
    expect(cookieToken(wrongPassword)).toBe('')
    expect(cookieToken(unknownEmail)).toBe('')
  })

  it('signs in with the right password and opens a new session', async () => {
    const email = nextEmail()
    await signup(post('/api/auth/signup', { email, password: PASSWORD }))
    fake.state.cookie = undefined

    const response = await signin(
      post('/api/auth/signin', { email: ` ${email.toUpperCase()} `, password: PASSWORD }),
    )
    const body = await response.json()
    const token = cookieToken(response)

    expect(response.status).toBe(200)
    expect(body.user.email).toBe(email)
    expect(token.length).toBeGreaterThan(20)
    expect(fake.state.sessions).toHaveLength(2)

    fake.state.cookie = token
    const sessionUser = await (await me()).json()
    expect(sessionUser.user).toMatchObject({ email })
    expect(typeof sessionUser.user.id).toBe('string')
  })

  it('answers 503 when accounts are not configured', async () => {
    fake.state.configured = false

    const response = await signin(post('/api/auth/signin', { email: nextEmail(), password: PASSWORD }))

    expect(response.status).toBe(503)
  })
})

describe('session', () => {
  it('returns a null user without a cookie or with a made-up token', async () => {
    expect((await (await me()).json()).user).toBeNull()

    fake.state.cookie = 'made-up-token'
    expect((await (await me()).json()).user).toBeNull()
  })

  it('signs out by removing the session and clearing the cookie', async () => {
    const email = nextEmail()
    const signedUp = await signup(post('/api/auth/signup', { email, password: PASSWORD }))
    const token = cookieToken(signedUp)

    fake.state.cookie = token
    expect((await (await me()).json()).user.email).toBe(email)

    const response = await signout(
      new NextRequest('http://localhost/api/auth/signout', {
        method: 'POST',
        headers: { cookie: `trustlens_session=${token}` },
      }),
    )

    expect(response.status).toBe(200)
    expect((await response.json()).success).toBe(true)
    expect(fake.state.sessions).toHaveLength(0)
    expect(fake.state.cookie).toBe(token)
    expect((await (await me()).json()).user).toBeNull()
  })

  it('signs out without a session or a database without failing', async () => {
    const response = await signout(new NextRequest('http://localhost/api/auth/signout', { method: 'POST' }))
    expect(response.status).toBe(200)

    fake.state.configured = false
    const noDb = await signout(
      new NextRequest('http://localhost/api/auth/signout', {
        method: 'POST',
        headers: { cookie: 'trustlens_session=anything' },
      }),
    )
    expect(noDb.status).toBe(200)
  })
})

describe('auth rate limits', () => {
  it('blocks sign-in attempts after 10 from one address', async () => {
    const email = nextEmail()
    const ip = '10.5.5.5'
    await signup(post('/api/auth/signup', { email, password: PASSWORD }, '10.4.99.99'))

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await signin(post('/api/auth/signin', { email, password: 'wrong password' }, ip))
      expect(response.status).toBe(401)
    }

    const blocked = await signin(post('/api/auth/signin', { email, password: PASSWORD }, ip))
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  }, 30_000)

  it('blocks sign-in attempts on one email from many addresses', async () => {
    const email = nextEmail()
    await signup(post('/api/auth/signup', { email, password: PASSWORD }))

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await signin(post('/api/auth/signin', { email, password: 'wrong password' }))
      expect(response.status).toBe(401)
    }

    const blocked = await signin(post('/api/auth/signin', { email, password: 'wrong password' }))
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  }, 30_000)

  it('blocks more than 5 sign-ups from one address per hour', async () => {
    const ip = '10.6.6.6'

    for (let index = 0; index < 5; index += 1) {
      const response = await signup(
        post('/api/auth/signup', { email: nextEmail(), password: PASSWORD }, ip),
      )
      expect(response.status).toBe(201)
    }

    const blocked = await signup(post('/api/auth/signup', { email: nextEmail(), password: PASSWORD }, ip))
    expect(blocked.status).toBe(429)
    expect(fake.state.users).toHaveLength(5)
  }, 30_000)
})
