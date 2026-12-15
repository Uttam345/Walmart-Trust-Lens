import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyzeImage, isGeminiConfigured, sendChatMessage } from '@/lib/gemini'

const KEY = 'GEMINI_API_KEY'
let original: string | undefined

beforeEach(() => {
  original = process.env[KEY]
})

afterEach(() => {
  if (original === undefined) {
    delete process.env[KEY]
  } else {
    process.env[KEY] = original
  }
})

describe('isGeminiConfigured', () => {
  it('is false when the key is absent', () => {
    delete process.env[KEY]
    expect(isGeminiConfigured()).toBe(false)
  })

  it('is false for the placeholder value from the docs', () => {
    process.env[KEY] = 'your_gemini_api_key_here'
    expect(isGeminiConfigured()).toBe(false)
  })

  it('is true when a key is set', () => {
    process.env[KEY] = 'test-key'
    expect(isGeminiConfigured()).toBe(true)
  })
})

describe('calls without a key', () => {
  // Guards the build regression: this module must import and throw lazily,
  // never at import time, or `next build` fails while collecting page data.
  beforeEach(() => {
    delete process.env[KEY]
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
