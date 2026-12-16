import { NextRequest, NextResponse } from 'next/server'
import { chatModel, isGeminiConfigured, sendChatMessage, type ChatTurn } from '@/lib/gemini'
import { groqModel, isGroqConfigured, sendGroqMessage } from '@/lib/groq'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { currentUser } from '@/lib/auth'

// One chat turn can cost money, so a caller may send at most this many per minute.
const MAX_MESSAGES_PER_TURN = 20
const MAX_MESSAGE_CHARS = 4000
const MAX_TOTAL_CHARS = 12_000
const MAX_CONTEXT_CHARS = 2000

// Fallback responses for common shopping queries
const fallbackResponses = {
  greeting: [
    "Hello! I'm your Walmart shopping assistant. I can help you find products, compare prices, and make smart shopping decisions. What are you looking for today?",
    "Hi there! I'm here to help you with your shopping needs. Whether you're looking for specific products or need recommendations, just let me know!",
    "Welcome! I can assist you with finding products, checking prices, and getting shopping advice. How can I help you today?"
  ],
  help: [
    "I can help you with:\n• Finding and comparing products\n• Getting price information\n• Product recommendations\n• Reading reviews and ratings\n• Finding deals and discounts\n• Sustainable shopping options\n\nWhat would you like to know?",
    "Here's what I can do for you:\n• Search for specific products\n• Compare different brands and prices\n• Suggest alternatives based on your budget\n• Help you find the best deals\n• Provide product information and reviews\n\nJust tell me what you're shopping for!"
  ],
  products: [
    "I'd be happy to help you find products! Could you tell me more specifically what you're looking for? For example: electronics, clothing, groceries, home goods, etc.?",
    "What type of product are you interested in? I can help you find the best options based on your needs and budget.",
    "Let me help you find what you need! Please describe the product you're looking for, and I'll provide recommendations and information."
  ],
  electronics: [
    "For electronics at Walmart, I recommend checking:\n• Latest smartphones and tablets\n• Laptops and computers\n• TVs and entertainment systems\n• Gaming consoles and accessories\n• Smart home devices\n\nWhat specific electronics are you interested in?"
  ],
  groceries: [
    "Walmart has great grocery options:\n• Fresh produce and organic foods\n• Pantry essentials and bulk items\n• Frozen and refrigerated items\n• International and specialty foods\n• Health and wellness products\n\nWhat groceries do you need?"
  ],
  clothing: [
    "Walmart offers affordable clothing options:\n• Men's, women's, and children's apparel\n• Seasonal and work clothing\n• Shoes and accessories\n• Plus-size and specialty fits\n• Brand names at great prices\n\nWhat type of clothing are you shopping for?"
  ],
  budget: [
    "I can help you find great deals and budget-friendly options! Walmart offers:\n• Rollback prices and special offers\n• Great Value brand products\n• Bulk buying options\n• Price matching on select items\n\nWhat's your budget range, and what are you looking to buy?"
  ],
  sustainability: [
    "Walmart has many sustainable options:\n• Eco-friendly products and packaging\n• Organic and locally-sourced items\n• Energy-efficient appliances\n• Sustainable clothing brands\n• Recyclable and biodegradable products\n\nWhat sustainable products interest you?"
  ]
}

function getFallbackResponse(userMessage: string): string {
  const message = userMessage.toLowerCase()

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)/.test(message)) {
    return fallbackResponses.greeting[Math.floor(Math.random() * fallbackResponses.greeting.length)]
  }
  if (/help|what can you do|how can you help|capabilities/.test(message)) {
    return fallbackResponses.help[Math.floor(Math.random() * fallbackResponses.help.length)]
  }
  if (/phone|laptop|computer|tv|electronics|gaming|console|tablet|smartphone/.test(message)) {
    return fallbackResponses.electronics[0]
  }
  if (/food|grocery|groceries|milk|bread|fruit|vegetable|meat|dairy|organic/.test(message)) {
    return fallbackResponses.groceries[0]
  }
  if (/clothes|clothing|shirt|pants|dress|shoes|jacket|apparel|fashion/.test(message)) {
    return fallbackResponses.clothing[0]
  }
  if (/cheap|budget|affordable|deal|discount|save|money|price/.test(message)) {
    return fallbackResponses.budget[0]
  }
  if (/sustainable|eco|environment|green|ecofriendly|carbon/.test(message)) {
    return fallbackResponses.sustainability[0]
  }
  if (/looking for|need|want|find|search|buy|purchase|shopping/.test(message)) {
    return fallbackResponses.products[Math.floor(Math.random() * fallbackResponses.products.length)]
  }

  return "I'm currently running in basic mode with limited AI features, but I can still help with your shopping needs! Tell me what you're looking for - whether it's electronics, groceries, clothing, or anything else - and I'll do my best to assist you with product information and recommendations."
}

type Provider = 'gemini' | 'groq'

/**
 * Chat runs on Groq. Gemini is the fallback here and does the image scanners.
 * The caller's choice wins when that key is set; null means a canned reply.
 * "grok" is accepted as the old spelling of "groq".
 */
function selectProvider(requested: unknown): Provider | null {
  if (requested === 'groq' || requested === 'grok') {
    if (isGroqConfigured()) return 'groq'
    return isGeminiConfigured() ? 'gemini' : null
  }
  if (requested === 'gemini') {
    if (isGeminiConfigured()) return 'gemini'
    return isGroqConfigured() ? 'groq' : null
  }
  if (isGroqConfigured()) return 'groq'
  return isGeminiConfigured() ? 'gemini' : null
}

interface IncomingMessage {
  type: 'user' | 'bot'
  content: string
}

interface ChatRequest {
  messages: IncomingMessage[]
  context?: unknown
  provider?: unknown
}

/** Checks the whole conversation, not only the last turn, so a long body cannot grow the prompt. */
function readRequest(body: unknown): ChatRequest | string {
  if (!body || typeof body !== 'object') return 'Send a JSON object with a messages list'

  const raw = body as { messages?: unknown; context?: unknown; provider?: unknown }
  if (!Array.isArray(raw.messages) || raw.messages.length === 0) return 'No messages provided'
  if (raw.messages.length > MAX_MESSAGES_PER_TURN) return 'Send at most 20 messages'

  const messages: IncomingMessage[] = []
  let totalChars = 0

  for (const item of raw.messages) {
    if (!item || typeof item !== 'object') return 'Each message must be an object'
    const { type, content } = item as { type?: unknown; content?: unknown }
    if (type !== 'user' && type !== 'bot') return 'Each message needs type "user" or "bot"'
    if (typeof content !== 'string') return 'Each message needs text content'
    if (content.length > MAX_MESSAGE_CHARS) return 'Message is too long'
    totalChars += content.length
    messages.push({ type, content })
  }

  if (totalChars > MAX_TOTAL_CHARS) {
    return 'Conversation is too long. Clear the chat and try again.'
  }

  const last = messages[messages.length - 1]
  if (last.type !== 'user') return 'The last message must come from the user'
  if (!last.content.trim()) return 'Type a message first'

  return { messages, context: raw.context, provider: raw.provider }
}

export async function POST(request: NextRequest) {
  // Only a signed-in user may spend the AI keys.
  const user = await currentUser()
  if (!user) {
    return NextResponse.json({ error: 'Sign in to use the assistant' }, { status: 401 })
  }

  const limit = rateLimit(`chat:${user.id}:${clientIp(request)}`, { max: 20, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many messages. Wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON body' }, { status: 400 })
  }

  const parsed = readRequest(body)
  if (typeof parsed === 'string') {
    return NextResponse.json({ error: parsed }, { status: 400 })
  }

  const { messages, context } = parsed
  const latestMessage = messages[messages.length - 1]

  try {
    const provider = selectProvider(parsed.provider)

    // No provider key is set, so answer with a canned reply instead of failing.
    if (!provider) {
      console.warn('No AI provider key is configured, using fallback mode')
      return NextResponse.json({
        success: true,
        message: getFallbackResponse(latestMessage.content),
        fallback: true,
        model: 'fallback',
        error: 'API key not configured',
      })
    }

    let contextText = 'General shopping assistance'
    try {
      contextText = context ? JSON.stringify(context).slice(0, MAX_CONTEXT_CHARS) : contextText
    } catch {
      contextText = 'General shopping assistance'
    }

    const systemPrompt = `You are TrustLens AI, Walmart's trusted shopping assistant. You help customers make informed purchasing decisions by:

1. **Product Analysis**: Analyze products for quality, value, and trustworthiness
2. **Price Comparison**: Help find the best deals and value propositions
3. **Safety & Reviews**: Highlight safety concerns and authentic customer feedback
4. **Sustainability**: Provide eco-friendly and sustainable product alternatives
5. **Personalized Recommendations**: Suggest products based on user preferences and needs

Always be helpful, honest, and focused on building customer trust. If you're unsure about something, say so rather than guessing.

Context: ${contextText}

Guidelines:
- Be concise but informative
- Focus on transparency and trust
- Consider budget and value
- Highlight authentic reviews and social proof
- Suggest sustainable alternatives when relevant
- Ask clarifying questions when needed
- Admit limitations and suggest verification methods

Respond as a knowledgeable, trustworthy shopping assistant.`

    const priorMessages = messages.slice(0, -1)
    const firstUserTurn = priorMessages.findIndex((msg) => msg.type === 'user')
    const history = (firstUserTurn === -1 ? [] : priorMessages.slice(firstUserTurn)).map(
      (msg): ChatTurn => ({ role: msg.type === 'user' ? 'user' : 'model', text: msg.content }),
    )

    // Groq writes the chat reply. Gemini is used when Groq is not configured.
    const aiResponse =
      provider === 'groq'
        ? await sendGroqMessage({
            systemInstruction: systemPrompt,
            history,
            message: latestMessage.content,
          })
        : await sendChatMessage({
            systemInstruction: systemPrompt,
            history,
            message: latestMessage.content,
          })

    return NextResponse.json({
      success: true,
      message: aiResponse,
      provider,
      model: provider === 'groq' ? groqModel() : chatModel(),
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Chat API Error:', error)

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    const busy = errorMessage.includes('429') || errorMessage.includes('quota') || errorMessage.includes('rate limit')

    return NextResponse.json({
      success: true,
      message: getFallbackResponse(latestMessage.content),
      fallback: true,
      model: 'fallback',
      error: busy ? 'AI service is busy right now' : 'AI service is not available right now',
    })
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'TrustLens AI Chat API is running',
    timestamp: new Date().toISOString(),
    providers: {
      gemini: { model: chatModel(), configured: isGeminiConfigured() },
      groq: { model: groqModel(), configured: isGroqConfigured() },
    },
  })
}
