"use client"

import { useState } from "react"
import { AIChat } from "@/components/ai-chat"
import { Toaster } from "@/components/ui/toaster"

interface ChatContext {
  scannedProducts: unknown[]
  userPreferences: Record<string, unknown>
  currentLocation: string
}

const emptyContext: ChatContext = {
  scannedProducts: [],
  userPreferences: {},
  currentLocation: "Unknown",
}

function loadChatContext(): ChatContext {
  if (typeof window === "undefined") return emptyContext

  try {
    const userData = localStorage.getItem("walmart-user-data")
    const scannedHistory = localStorage.getItem("walmart-scan-history")

    return {
      scannedProducts: scannedHistory ? JSON.parse(scannedHistory).slice(-5) : [],
      userPreferences: userData ? JSON.parse(userData) : {},
      currentLocation: "Unknown",
    }
  } catch (error) {
    console.error("Error loading user context:", error)
    return emptyContext
  }
}

export function AssistantView() {
  // Context is only sent with a message, so reading it once on mount is safe.
  const [chatContext] = useState(loadChatContext)

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-white">
      <div className="flex flex-1 flex-col overflow-hidden">
        <AIChat context={chatContext} />
      </div>
      <Toaster />
    </div>
  )
}
