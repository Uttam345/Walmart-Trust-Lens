/**
 * Groq (groq.com) writes the chat replies. The API is OpenAI-compatible,
 * so plain fetch keeps us free of another SDK dependency.
 * Docs: https://console.groq.com/docs/api-reference
 */
import type { ChatTurn } from './gemini'

export const GROQ_MODEL = process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b'

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'

// The example key in .env.example counts as "not set".
function readApiKey(): string | undefined {
  const apiKey = process.env.GROQ_API_KEY
  return apiKey && apiKey !== 'your_groq_api_key_here' ? apiKey : undefined
}

export function isGroqConfigured(): boolean {
  return Boolean(readApiKey())
}

/**
 * Send one turn of a conversation and return the reply as text.
 * History is passed in by the caller so that no user state is kept in the server.
 */
export async function sendGroqMessage(params: {
  systemInstruction: string
  history: ChatTurn[]
  message: string
}): Promise<string> {
  const apiKey = readApiKey()

  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  const messages = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.map((turn) => ({
      role: turn.role === 'model' ? 'assistant' : 'user',
      content: turn.text,
    })),
    { role: 'user', content: params.message },
  ]

  const response = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      temperature: 0.3,
      max_tokens: 2048,
    }),
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`Groq request failed with status ${response.status}`)
  }

  const data = await response.json()
  return data?.choices?.[0]?.message?.content ?? ''
}
