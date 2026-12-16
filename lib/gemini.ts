import { GoogleGenAI, type Content } from '@google/genai'

/**
 * Stable Gemini models. See https://ai.google.dev/gemini-api/docs/models
 * `gemini-1.5-*` is retired; `gemini-2.5-*` is legacy-access only.
 * Both can be overridden per deployment without touching code.
 *
 * The names are read on each call: serverless hosts may fill process.env only
 * after modules load.
 */
const DEFAULT_MODEL = 'gemini-3.8-flash'
const REQUEST_TIMEOUT_MS = 30_000

export function chatModel(): string {
  return process.env.GEMINI_CHAT_MODEL || DEFAULT_MODEL
}

export function visionModel(): string {
  return process.env.GEMINI_VISION_MODEL || DEFAULT_MODEL
}

export interface ImageInput {
  /** Base64 image payload without the data-URL prefix. */
  data: string
  mimeType: string
}

export interface ChatTurn {
  role: 'user' | 'model'
  text: string
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY
  return Boolean(apiKey && apiKey !== 'your_gemini_api_key_here')
}

// Created on first use so that builds and routes without a key never throw.
let client: GoogleGenAI | null = null
let clientKey = ''

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY
  if (!isGeminiConfigured() || !apiKey) {
    throw new Error('GEMINI_API_KEY is not configured')
  }
  if (!client || clientKey !== apiKey) {
    clientKey = apiKey
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: REQUEST_TIMEOUT_MS },
    })
  }
  return client
}

/**
 * Analyse an image and return the raw model text (JSON-mime by default so the
 * scan routes can parse it directly).
 */
export async function analyzeImage(
  prompt: string,
  image: ImageInput,
  options: { json?: boolean } = {},
): Promise<string> {
  const response = await getClient().models.generateContent({
    model: visionModel(),
    contents: [prompt, { inlineData: { data: image.data, mimeType: image.mimeType } }],
    config: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      ...(options.json === false ? {} : { responseMimeType: 'application/json' }),
    },
  })

  return response.text ?? ''
}

/**
 * Send one turn of a conversation. History is passed in by the caller so that
 * no user state is kept in the server process.
 */
export async function sendChatMessage(params: {
  systemInstruction: string
  history: ChatTurn[]
  message: string
}): Promise<string> {
  const history: Content[] = params.history.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }))

  const chat = getClient().chats.create({
    model: chatModel(),
    history,
    config: {
      systemInstruction: params.systemInstruction,
      temperature: 0.6,
      maxOutputTokens: 1024,
    },
  })

  const response = await chat.sendMessage({ message: params.message })
  return response.text ?? ''
}
