import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { groqModel, isGroqConfigured, sendGroqMessage } from '@/lib/groq'

const KEYS = ['GROQ_API_KEY', 'GROQ_MODEL']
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

describe('isGroqConfigured', () => {
  it('is false when the key is absent', () => {
    delete process.env.GROQ_API_KEY
    expect(isGroqConfigured()).toBe(false)
  })

  it('is true when a key is set', () => {
    process.env.GROQ_API_KEY = 'test-key'
    expect(isGroqConfigured()).toBe(true)
  })
})

describe('groqModel', () => {
  it('uses the default model and reads GROQ_MODEL at call time', () => {
    delete process.env.GROQ_MODEL
    expect(groqModel()).toBe('openai/gpt-oss-120b')

    process.env.GROQ_MODEL = 'custom-model'
    expect(groqModel()).toBe('custom-model')
  })
})

describe('sendGroqMessage', () => {
  it('rejects with a clear message when the key is missing', async () => {
    delete process.env.GROQ_API_KEY
    await expect(
      sendGroqMessage({ systemInstruction: 'be helpful', history: [], message: 'hello' }),
    ).rejects.toThrow(/GROQ_API_KEY/)
  })
})
