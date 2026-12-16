import { NextResponse } from 'next/server'
import { chatModel, isGeminiConfigured, visionModel } from '@/lib/gemini'
import { groqModel, isGroqConfigured } from '@/lib/groq'
import { isMongoConfigured } from '@/lib/mongo'
import { isWalmartConfigured } from '@/lib/walmart'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gemini = isGeminiConfigured()
  const groq = isGroqConfigured()
  const mongo = isMongoConfigured()
  const walmart = isWalmartConfigured()

  return NextResponse.json({
    status: gemini && groq && mongo ? 'healthy' : 'degraded',
    providers: {
      gemini: gemini ? 'configured' : 'missing GEMINI_API_KEY',
      groq: groq ? 'configured' : 'missing GROQ_API_KEY',
    },
    models: {
      chat: groqModel(),
      vision: visionModel(),
      fallbackChat: chatModel(),
    },
    services: {
      mongodb: mongo ? 'configured' : 'missing MONGODB_URI',
      walmart: walmart
        ? 'configured'
        : 'missing WALMART_CONSUMER_ID or WALMART_PRIVATE_KEY',
    },
    timestamp: new Date().toISOString(),
  })
}
