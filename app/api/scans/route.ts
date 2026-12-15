import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { currentUser } from '@/lib/auth'
import { isMongoConfigured } from '@/lib/mongo'
import { listScans } from '@/lib/scans'

export const dynamic = 'force-dynamic'

/** The signed-in user's scan history. */
export async function GET() {
  const user = await currentUser()
  if (!user) {
    return NextResponse.json({ error: 'Sign in to see your scans' }, { status: 401 })
  }

  if (!isMongoConfigured()) {
    return NextResponse.json({ error: 'Accounts are not available yet' }, { status: 503 })
  }

  try {
    return NextResponse.json({ scans: await listScans(new ObjectId(user.id)) })
  } catch (error) {
    console.error('Scan history read failed:', error)
    return NextResponse.json({ error: 'Could not read your scans' }, { status: 500 })
  }
}
