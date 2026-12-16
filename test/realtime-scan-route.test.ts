import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  analyzeImage: vi.fn(),
  isGeminiConfigured: vi.fn(() => true),
  currentUser: vi.fn(
    async (): Promise<{ id: string; email: string; createdAt: string } | null> => ({
      id: '507f1f77bcf86cd799439011',
      email: 'a@b.co',
      createdAt: '',
    }),
  ),
}))

vi.mock('@/lib/auth', () => ({ currentUser: mocks.currentUser }))
vi.mock('@/lib/gemini', () => ({
  chatModel: () => 'test-chat',
  visionModel: () => 'test-vision',
  isGeminiConfigured: mocks.isGeminiConfigured,
  analyzeImage: mocks.analyzeImage,
  sendChatMessage: vi.fn(),
}))

import { POST as realtimeScan } from '@/app/api/realtime-scan/route'

const IMAGE = Buffer.from('a small fake jpeg payload for tests').toString('base64')
const DATA_URL = `data:image/jpeg;base64,${IMAGE}`

let ipCounter = 0
function nextIp(): string {
  ipCounter += 1
  return `10.2.0.${ipCounter}`
}

function post(body: unknown, ip: string = nextIp()): NextRequest {
  return new NextRequest('http://localhost/api/realtime-scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.isGeminiConfigured.mockReturnValue(true)
  mocks.currentUser.mockResolvedValue({
    id: '507f1f77bcf86cd799439011',
    email: 'a@b.co',
    createdAt: '',
  })
  mocks.analyzeImage.mockResolvedValue(
    JSON.stringify({
      itemName: 'Glass jar',
      category: 'recycle',
      condition: 'good',
      confidence: 0.82,
      quickAnalysis: 'A clean glass jar can go in the glass recycling.',
      sustainabilityScore: 74,
      carbonImpact: 'low',
      quickTips: ['Rinse it', 'Leave the lid off', 'Check your local rules', 'Extra tip'],
      actionRequired: 'none',
    }),
  )
})

describe('/api/realtime-scan checks', () => {
  it('answers 401 without a session', async () => {
    mocks.currentUser.mockResolvedValueOnce(null)
    const response = await realtimeScan(post({ imageData: DATA_URL }))

    expect(response.status).toBe(401)
  })

  it('answers 503 with a clear message when Gemini is not configured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false)
    const response = await realtimeScan(post({ imageData: DATA_URL }))
    const body = await response.json()

    expect(response.status).toBe(503)
    expect(body.error).toContain('GEMINI_API_KEY')
  })

  it('answers 400 for a body that is not JSON', async () => {
    const response = await realtimeScan(post('{not json'))

    expect(response.status).toBe(400)
  })

  it('answers 400 for an unknown mode', async () => {
    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'x-ray' }))

    expect(response.status).toBe(400)
    expect(mocks.analyzeImage).not.toHaveBeenCalled()
  })

  it('answers 400 for a missing, wrong-type or malformed image', async () => {
    expect((await realtimeScan(post({}))).status).toBe(400)
    expect((await realtimeScan(post({ imageData: 42 }))).status).toBe(400)
    expect((await realtimeScan(post({ imageData: 'x' }))).status).toBe(400)
    expect((await realtimeScan(post({ imageData: 'data:text/plain;base64,aGVsbG8gd29ybGQgdGVzdA==' }))).status).toBe(400)
    expect((await realtimeScan(post({ imageData: 'data:image/png;base64,!!!!' }))).status).toBe(400)
    expect(mocks.analyzeImage).not.toHaveBeenCalled()
  })

  it('answers 413 for an image over the size limit', async () => {
    const response = await realtimeScan(post({ imageData: 'A'.repeat(6_000_001) }))

    expect(response.status).toBe(413)
    expect(mocks.analyzeImage).not.toHaveBeenCalled()
  })
})

describe('/api/realtime-scan product mode', () => {
  it('returns the parsed product scan result', async () => {
    mocks.analyzeImage.mockResolvedValueOnce(
      JSON.stringify({
        detected: true,
        productName: 'Milk',
        category: 'Dairy',
        confidence: 91,
        isProduct: true,
        isBarcode: true,
        isText: true,
        suggestions: ['Hold still'],
        action: 'capture',
      }),
    )

    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'product' }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.result).toMatchObject({
      detected: true,
      productName: 'Milk',
      confidence: 91,
      isBarcode: true,
      action: 'capture',
    })
    expect(mocks.analyzeImage).toHaveBeenCalledWith(expect.any(String), { data: IMAGE, mimeType: 'image/jpeg' })
  })

  it('returns safe empty values for missing fields', async () => {
    mocks.analyzeImage.mockResolvedValueOnce('{}')

    const response = await realtimeScan(post({ imageData: DATA_URL }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.result).toMatchObject({
      detected: false,
      confidence: 0,
      isProduct: false,
      suggestions: [],
      action: 'scan_more',
    })
  })

  it('answers 502 instead of inventing a result when the model text is not JSON', async () => {
    mocks.analyzeImage.mockResolvedValueOnce('I cannot see the image clearly.')

    const response = await realtimeScan(post({ imageData: DATA_URL }))
    const body = await response.json()

    expect(response.status).toBe(502)
    expect(body.success).toBe(false)
    expect(body.result).toBeUndefined()
  })
})

describe('/api/realtime-scan eco mode', () => {
  it('returns the parsed eco result and keeps at most three tips', async () => {
    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'eco' }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.mode).toBe('eco')
    expect(body.result).toMatchObject({
      itemName: 'Glass jar',
      category: 'recycle',
      condition: 'good',
      confidence: 0.82,
      sustainabilityScore: 74,
      carbonImpact: 'low',
    })
    expect(body.result.quickTips).toHaveLength(3)
    expect(mocks.analyzeImage).toHaveBeenCalledWith(expect.stringContaining('eco-analysis'), {
      data: IMAGE,
      mimeType: 'image/jpeg',
    })
  })

  it('does not invent a score or a category when fields are missing', async () => {
    mocks.analyzeImage.mockResolvedValueOnce(
      JSON.stringify({ itemName: 'Mystery item', category: 'not-a-category', carbonImpact: 'huge' }),
    )

    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'eco' }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.result).toMatchObject({
      itemName: 'Mystery item',
      category: 'unknown',
      condition: 'unclear',
      confidence: 0,
      sustainabilityScore: 0,
      carbonImpact: 'unknown',
      quickTips: [],
    })
  })

  it('answers 502 when the model text is not JSON', async () => {
    mocks.analyzeImage.mockResolvedValueOnce('Sorry, try again.')

    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'eco' }))
    const body = await response.json()

    expect(response.status).toBe(502)
    expect(body.success).toBe(false)
    expect(body.result).toBeUndefined()
  })

  it('turns an upstream 429 into a 429', async () => {
    mocks.analyzeImage.mockRejectedValueOnce(new Error('Gemini request failed with status 429'))

    const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'eco' }))
    const body = await response.json()

    expect(response.status).toBe(429)
    expect(body.error).toContain('busy')
  })
})

describe('/api/realtime-scan rate limit', () => {
  it('limits one user to 30 scans per minute', async () => {
    const ip = '10.8.8.8'
    for (let index = 0; index < 30; index += 1) {
      mocks.analyzeImage.mockResolvedValueOnce('{}')
      const response = await realtimeScan(post({ imageData: DATA_URL, mode: 'product' }, ip))
      expect(response.status).toBe(200)
    }

    const blocked = await realtimeScan(post({ imageData: DATA_URL, mode: 'product' }, ip))
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})
