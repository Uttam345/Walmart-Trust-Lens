import { NextResponse } from 'next/server'
import { currentUser } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json({ user: await currentUser() })
  } catch (error) {
    console.error('Session read failed:', error)
    return NextResponse.json({ user: null })
  }
}
