import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyzeImage, chatModel, isGeminiConfigured, sendChatMessage, visionModel } from '@/lib/gemini'

const KEYS = ['GEMINI_API_KEY', 'GEMINI_CHAT_MODEL', 'GEMINI_VISION_MODEL']
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of KEYS) saved[key] = process.env[key]
})

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = saved[key]
    }
  }
})

describe('isGeminiConfigured', () => {
  it('is false when the key is absent', () => {
    delete process.env.GEMINI_API_KEY
    expect(isGeminiConfigured()).toBe(false)
  })

  it('is false for the placeholder value from the docs', () => {
    process.env.GEMINI_API_KEY = 'your_gemini_api_key_here'
    expect(isGeminiConfigured()).toBe(false)
  })

  it('is true when a key is set', () => {
    process.env.GEMINI_API_KEY = 'test-key'
    expect(isGeminiConfigured()).toBe(true)
  })
})

describe('model names', () => {
  it('uses the stable default and reads overrides at call time', () => {
    delete process.env.GEMINI_CHAT_MODEL
    delete process.env.GEMINI_VISION_MODEL
    expect(chatModel()).toBe('gemini-3.8-flash')
    expect(visionModel()).toBe('gemini-3.8-flash')

    process.env.GEMINI_CHAT_MODEL = 'custom-chat'
    process.env.GEMINI_VISION_MODEL = 'custom-vision'
    expect(chatModel()).toBe('custom-chat')
    expect(visionModel()).toBe('custom-vision')
  })
})

describe('calls without a key', () => {
  // Guards the build regression: this module must import and throw lazily,
  // never at import time, or `next build` fails while collecting page data.
  beforeEach(() => {
    delete process.env.GEMINI_API_KEY
  })

  it('analyzeImage rejects with a clear message', async () => {
    await expect(analyzeImage('describe this', { data: 'x', mimeType: 'image/png' })).rejects.toThrow(
      /GEMINI_API_KEY/,
    )
  })

  it('sendChatMessage rejects with a clear message', async () => {
    await expect(
      sendChatMessage({ systemInstruction: 'be helpful', history: [], message: 'hello' }),
    ).rejects.toThrow(/GEMINI_API_KEY/)
  })
})
