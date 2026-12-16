import type { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The providers are mocked so this test checks the choice, not the network.
const mocks = vi.hoisted(() => ({
  sendChatMessage: vi.fn(async () => 'gemini reply'),
  sendGroqMessage: vi.fn(async () => 'groq reply'),
  isGeminiConfigured: vi.fn(() => true),
  isGroqConfigured: vi.fn(() => true),
}))

// A signed-in user, so the route gets past its session check.
vi.mock('@/lib/auth', () => ({
  currentUser: vi.fn(async () => ({ id: '507f1f77bcf86cd799439011', email: 'a@b.co', createdAt: '' })),
}))

vi.mock('@/lib/gemini', () => ({
  chatModel: () => 'gemini-chat-model',
  visionModel: () => 'gemini-vision-model',
  isGeminiConfigured: mocks.isGeminiConfigured,
  sendChatMessage: mocks.sendChatMessage,
}))

vi.mock('@/lib/groq', () => ({
  groqModel: () => 'groq-model',
  isGroqConfigured: mocks.isGroqConfigured,
  sendGroqMessage: mocks.sendGroqMessage,
}))

import { POST as chat } from '@/app/api/chat/route'

function post(body: unknown): NextRequest {
  return new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }) as unknown as NextRequest
}

const messages = [{ type: 'user', content: 'Should I buy this?' }]

beforeEach(() => {
  vi.clearAllMocks()
  mocks.isGeminiConfigured.mockReturnValue(true)
  mocks.isGroqConfigured.mockReturnValue(true)
})

describe('/api/chat provider choice', () => {
  it('sends the chat to Groq by default', async () => {
    const response = await chat(post({ messages }))
    const body = await response.json()

    expect(mocks.sendGroqMessage).toHaveBeenCalledOnce()
    expect(mocks.sendChatMessage).not.toHaveBeenCalled()
    expect(body.provider).toBe('groq')
    expect(body.model).toBe('groq-model')
    expect(body.message).toBe('groq reply')
  })

  it('accepts the old "grok" spelling as Groq', async () => {
    const response = await chat(post({ provider: 'grok', messages }))
    const body = await response.json()

    expect(mocks.sendGroqMessage).toHaveBeenCalledOnce()
    expect(body.provider).toBe('groq')
  })

  it('uses Gemini when the caller asks for it', async () => {
    const response = await chat(post({ provider: 'gemini', messages }))
    const body = await response.json()

    expect(mocks.sendChatMessage).toHaveBeenCalledOnce()
    expect(mocks.sendGroqMessage).not.toHaveBeenCalled()
    expect(body.provider).toBe('gemini')
    expect(body.message).toBe('gemini reply')
  })

  it('uses Gemini when Groq is asked for but has no key', async () => {
    mocks.isGroqConfigured.mockReturnValue(false)

    const response = await chat(post({ provider: 'groq', messages }))
    const body = await response.json()

    expect(mocks.sendChatMessage).toHaveBeenCalledOnce()
    expect(body.provider).toBe('gemini')
  })

  it('answers with a canned reply when neither provider has a key', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false)
    mocks.isGroqConfigured.mockReturnValue(false)

    const response = await chat(post({ messages }))
    const body = await response.json()

    expect(mocks.sendChatMessage).not.toHaveBeenCalled()
    expect(mocks.sendGroqMessage).not.toHaveBeenCalled()
    expect(body.fallback).toBe(true)
  })
})
