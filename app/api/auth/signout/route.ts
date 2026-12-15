import { NextRequest, NextResponse } from 'next/server'
import { endSession, SESSION_COOKIE } from '@/lib/auth'
import { isMongoConfigured } from '@/lib/mongo'

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value

  if (token && isMongoConfigured()) {
    try {
      await endSession(token)
    } catch (error) {
      console.error('Sign out failed:', error)
    }
  }

  const response = NextResponse.json({ success: true })
  response.cookies.set({ name: SESSION_COOKIE, value: '', path: '/', maxAge: 0 })
  return response
}
