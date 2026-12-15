import { cookies } from 'next/headers'
import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { getDb, isMongoConfigured } from './mongo'

export const SESSION_COOKIE = 'trustlens_session'
const SESSION_DAYS = 30
const BCRYPT_ROUNDS = 12

// _id is left out: the driver adds it and types reads as WithId<T>.
export interface UserDoc {
  email: string
  passwordHash: string
  createdAt: Date
  updatedAt: Date
}

export interface SessionDoc {
  tokenHash: string
  userId: ObjectId
  createdAt: Date
  expiresAt: Date
}

export interface AuthUser {
  id: string
  email: string
  createdAt: string
}

/** One schema for both forms, so the rules live in one place. */
export const credentialsSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
})

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

/** Only the hash of a session token is stored, so a copy of the database cannot sign in. */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function createSession(userId: ObjectId): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb()
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)

  await db.collection<SessionDoc>('sessions').insertOne({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date(),
    expiresAt,
  })

  return { token, expiresAt }
}

export async function endSession(token: string): Promise<void> {
  const db = await getDb()
  await db.collection('sessions').deleteOne({ tokenHash: hashToken(token) })
}

/** The signed-in user for this request, or null. A database error reads as "no user". */
export async function currentUser(): Promise<AuthUser | null> {
  if (!isMongoConfigured()) return null

  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value
    if (!token) return null

    const db = await getDb()
    const session = await db.collection<SessionDoc>('sessions').findOne({ tokenHash: hashToken(token) })
    if (!session || session.expiresAt.getTime() <= Date.now()) return null

    const user = await db.collection<UserDoc>('users').findOne({ _id: session.userId })
    if (!user) return null

    return { id: user._id.toString(), email: user.email, createdAt: user.createdAt.toISOString() }
  } catch (error) {
    console.error('Session read failed:', error)
    return null
  }
}

export function sessionCookie(token: string, expiresAt: Date) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  }
}
