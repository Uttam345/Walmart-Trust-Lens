import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isGroqConfigured, sendGroqMessage } from '@/lib/groq'

const KEY = 'GROQ_API_KEY'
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

describe('isGroqConfigured', () => {
  it('is false when the key is absent', () => {
    delete process.env[KEY]
    expect(isGroqConfigured()).toBe(false)
  })

  it('is true when a key is set', () => {
    process.env[KEY] = 'test-key'
    expect(isGroqConfigured()).toBe(true)
  })
})

describe('sendGroqMessage', () => {
  it('rejects with a clear message when the key is missing', async () => {
    delete process.env[KEY]
    await expect(
      sendGroqMessage({ systemInstruction: 'be helpful', history: [], message: 'hello' }),
    ).rejects.toThrow(/GROQ_API_KEY/)
  })
})
