import { NextRequest, NextResponse } from 'next/server'
import {
  credentialsSchema,
  createSession,
  normalizeEmail,
  sessionCookie,
  verifyPassword,
  type UserDoc,
} from '@/lib/auth'
import { getDb, isMongoConfigured } from '@/lib/mongo'
import { clientIp, rateLimit } from '@/lib/rate-limit'

// A stand-in hash. Comparing against it keeps the reply time the same when the
// email has no account, so the timing does not tell an attacker which emails exist.
const DUMMY_HASH = '$2b$12$xkjs2FJEysAv5GkjkK2jEO.1KKLn9wN9H3g13Da8jmbJq.z1rAW6q'

export async function POST(request: NextRequest) {
  const limit = rateLimit(`signin:${clientIp(request)}`, { max: 10, windowMs: 15 * 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  if (!isMongoConfigured()) {
    return NextResponse.json({ error: 'Accounts are not available yet' }, { status: 503 })
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter your email and password' }, { status: 400 })
  }

  const email = normalizeEmail(parsed.data.email)
  // A second limit per email slows guessing from many addresses.
  const emailLimit = rateLimit(`signin:email:${email}`, { max: 10, windowMs: 15 * 60_000 })
  if (!emailLimit.ok) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(emailLimit.retryAfterSeconds) } },
    )
  }

  try {
    const db = await getDb()
    const user = await db.collection<UserDoc>('users').findOne({ email })

    // The same message and the same work for a wrong email and a wrong password,
    // so the reply does not reveal which accounts exist.
    if (!user) {
      await verifyPassword(parsed.data.password, DUMMY_HASH)
      return NextResponse.json({ error: 'Email or password is not correct' }, { status: 401 })
    }

    if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: 'Email or password is not correct' }, { status: 401 })
    }

    const session = await createSession(user._id)
    const response = NextResponse.json({ user: { id: user._id.toString(), email: user.email } })
    response.cookies.set(sessionCookie(session.token, session.expiresAt))
    return response
  } catch (error) {
    console.error('Sign in failed:', error)
    return NextResponse.json({ error: 'Could not sign in' }, { status: 500 })
  }
}
