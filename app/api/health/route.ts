import { NextResponse } from 'next/server'
import { CHAT_MODEL, VISION_MODEL, isGeminiConfigured } from '@/lib/gemini'
import { GROQ_MODEL, isGroqConfigured } from '@/lib/groq'
import { isMongoConfigured } from '@/lib/mongo'
import { isWalmartConfigured } from '@/lib/walmart'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gemini = isGeminiConfigured()
  const groq = isGroqConfigured()

  return NextResponse.json({
    status: gemini && groq ? 'healthy' : 'degraded',
    providers: {
      gemini: gemini ? 'configured' : 'missing GEMINI_API_KEY',
      groq: groq ? 'configured' : 'missing GROQ_API_KEY',
    },
    models: {
      chat: GROQ_MODEL,
      vision: VISION_MODEL,
      fallbackChat: CHAT_MODEL,
    },
    services: {
      mongodb: isMongoConfigured() ? 'configured' : 'missing MONGODB_URI',
      walmart: isWalmartConfigured() ? 'configured' : 'missing WALMART_CONSUMER_ID or WALMART_PRIVATE_KEY',
    },
    timestamp: new Date().toISOString(),
  })
}
