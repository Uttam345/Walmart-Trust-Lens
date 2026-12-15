import { NextRequest, NextResponse } from 'next/server'
import {
  credentialsSchema,
  createSession,
  hashPassword,
  normalizeEmail,
  sessionCookie,
  type UserDoc,
} from '@/lib/auth'
import { getDb, isMongoConfigured } from '@/lib/mongo'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  const limit = rateLimit(`signup:${clientIp(request)}`, { max: 5, windowMs: 60 * 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many accounts created from this address. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  if (!isMongoConfigured()) {
    return NextResponse.json({ error: 'Accounts are not available yet' }, { status: 503 })
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 })
  }

  const email = normalizeEmail(parsed.data.email)
  const passwordHash = await hashPassword(parsed.data.password)
  const now = new Date()

  try {
    const db = await getDb()
    const users = db.collection<UserDoc>('users')

    if (await users.findOne({ email })) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 })
    }

    const { insertedId } = await users.insertOne({ email, passwordHash, createdAt: now, updatedAt: now })
    const session = await createSession(insertedId)

    const response = NextResponse.json(
      { user: { id: insertedId.toString(), email } },
      { status: 201 },
    )
    response.cookies.set(sessionCookie(session.token, session.expiresAt))
    return response
  } catch (error) {
    // Two signups with the same email can pass the check above at the same time.
    if ((error as { code?: number }).code === 11000) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 })
    }
    console.error('Sign up failed:', error)
    return NextResponse.json({ error: 'Could not create the account' }, { status: 500 })
  }
}
