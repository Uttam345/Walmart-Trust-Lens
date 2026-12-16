import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { analyzeImage, isGeminiConfigured, visionModel } from '@/lib/gemini'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { currentUser } from '@/lib/auth'

/** About 4 MB of JPEG once decoded. A camera frame is far smaller. */
const MAX_IMAGE_CHARS = 6_000_000

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

// Missing or malformed fields get safe empty values. No score or confidence is invented.
const quickScanSchema = z.object({
  detected: z.boolean().catch(false),
  productName: z.string().nullable().optional().catch(null),
  category: z.string().nullable().optional().catch(null),
  confidence: z.coerce.number().catch(0).transform((value) => clamp(value, 0, 100)),
  isProduct: z.boolean().catch(false),
  isBarcode: z.boolean().catch(false),
  isText: z.boolean().catch(false),
  suggestions: z.array(z.string()).catch([]),
  action: z
    .enum(['scan_more', 'capture', 'adjust_angle', 'move_closer', 'add_light'])
    .catch('scan_more'),
})

const ecoScanSchema = z.object({
  itemName: z.string().trim().min(1).catch('Item'),
  category: z
    .enum(['donate', 'recycle', 'waste', 'reuse', 'hazardous', 'unknown'])
    .catch('unknown'),
  condition: z
    .enum(['excellent', 'good', 'fair', 'poor', 'hazardous', 'unclear'])
    .catch('unclear'),
  confidence: z.coerce.number().catch(0).transform((value) => clamp(value, 0, 1)),
  quickAnalysis: z.string().trim().catch(''),
  sustainabilityScore: z.coerce.number().catch(0).transform((value) => clamp(value, 0, 100)),
  carbonImpact: z.enum(['low', 'medium', 'high', 'unknown']).catch('unknown'),
  quickTips: z
    .array(z.string().trim().min(1))
    .catch([])
    .transform((tips) => tips.slice(0, 3)),
  actionRequired: z.enum(['immediate', 'plan', 'research', 'none']).optional().catch(undefined),
})

type QuickScanResult = z.infer<typeof quickScanSchema>
type EcoScanResult = z.infer<typeof ecoScanSchema>

const PRODUCT_PROMPT = `Analyze this image quickly for product scanning. Respond in JSON format:
{
  "detected": boolean,
  "productName": "string or null",
  "category": "string or null",
  "confidence": number (0-100),
  "isProduct": boolean,
  "isBarcode": boolean,
  "isText": boolean,
  "suggestions": ["array of scanning tips"],
  "action": "scan_more|capture|adjust_angle|move_closer|add_light"
}

Focus on:
- Is there a clear product visible?
- Can you read product name/brand?
- Is there a barcode visible?
- Is the image quality good enough for detailed analysis?
- What should the user do next?

Be quick and decisive. If unsure, suggest improvements.`

const ECO_PROMPT = `You are an eco-analysis AI. Analyze this image quickly.

Identify the item and classify it:
- "donate": Good condition items for reuse
- "recycle": Materials for processing (plastic, metal, paper)
- "reuse": Items for repurposing
- "waste": Regular disposal needed
- "hazardous": Special disposal (batteries, chemicals)
- "unknown": Cannot determine

Return JSON:
{
  "itemName": "brief name",
  "category": "category",
  "condition": "excellent|good|fair|poor|hazardous|unclear",
  "confidence": 0.0-1.0,
  "quickAnalysis": "1 sentence summary",
  "sustainabilityScore": 0-100,
  "carbonImpact": "low|medium|high",
  "quickTips": ["max 3 tips"],
  "actionRequired": "immediate|plan|research|none"
}`

class ImageError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

/** Accepts a camera data URL (JPEG, PNG or WebP) or raw base64 of those types. */
function readImage(value: unknown): { data: string; mimeType: string } {
  if (value === undefined || value === null || value === '') {
    throw new ImageError('No image data provided', 400)
  }
  if (typeof value !== 'string') {
    throw new ImageError('Send the image as text', 400)
  }
  if (value.length > MAX_IMAGE_CHARS) {
    throw new ImageError('Image is too large. Send a smaller photo.', 413)
  }

  let data = value
  let mimeType = 'image/jpeg'

  if (value.startsWith('data:')) {
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value)
    if (!match) {
      throw new ImageError('Send a JPEG, PNG or WebP image', 400)
    }
    mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1]
    data = match[2]
  }

  if (data.length < 16 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw new ImageError('Send a valid image', 400)
  }

  return { data, mimeType }
}

/** Reads the model JSON. Returns null when the answer is not usable; no values are invented. */
function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const clean = text.replace(/```json\n?|\n?```/g, '').trim()
    const value = JSON.parse(clean)
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  // Only a signed-in user may spend the AI keys.
  const user = await currentUser()
  if (!user) {
    return NextResponse.json({ success: false, error: 'Sign in to use the scanner' }, { status: 401 })
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Image analysis is not set up yet. Add GEMINI_API_KEY on the server.' },
      { status: 503 },
    )
  }

  // The camera sends several frames, so the limit is higher than for chat.
  const limit = rateLimit(`scan:${user.id}:${clientIp(request)}`, { max: 30, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { success: false, error: 'Too many scans. Wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Send a JSON body with imageData' }, { status: 400 })
    }

    const { imageData, mode = 'product' } = body as { imageData?: unknown; mode?: unknown }
    if (mode !== 'product' && mode !== 'eco') {
      return NextResponse.json({ success: false, error: 'Mode must be "product" or "eco"' }, { status: 400 })
    }

    let image: { data: string; mimeType: string }
    try {
      image = readImage(imageData)
    } catch (error) {
      if (error instanceof ImageError) {
        return NextResponse.json({ success: false, error: error.message }, { status: error.status })
      }
      throw error
    }

    const text = await analyzeImage(mode === 'eco' ? ECO_PROMPT : PRODUCT_PROMPT, image)
    const parsed = parseJsonObject(text)

    if (!parsed) {
      return NextResponse.json(
        { success: false, error: 'The image could not be analyzed. Try again.' },
        { status: 502 },
      )
    }

    if (mode === 'eco') {
      const result: EcoScanResult = ecoScanSchema.parse(parsed)
      return NextResponse.json({
        success: true,
        result,
        timestamp: new Date().toISOString(),
        model: visionModel(),
        mode,
      })
    }

    const result: QuickScanResult = quickScanSchema.parse(parsed)
    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
      model: visionModel(),
      mode,
    })
  } catch (error) {
    console.error('Realtime scan error:', error)

    if (error instanceof Error && error.message.includes('429')) {
      return NextResponse.json(
        { success: false, error: 'The image service is busy. Wait a minute and try again.' },
        { status: 429 },
      )
    }

    return NextResponse.json(
      { success: false, error: 'The image could not be analyzed. Try again.' },
      { status: 502 },
    )
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'Realtime Scanner API is running',
    timestamp: new Date().toISOString(),
    model: visionModel(),
    modes: ['product', 'eco'],
  })
}
