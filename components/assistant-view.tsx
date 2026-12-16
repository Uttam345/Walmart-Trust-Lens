"use client"

import { useEffect, useState } from "react"
import { AIChat } from "@/components/ai-chat"
import { loadScanHistory } from "@/lib/scan-history"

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

/** Recent scans from this browser, used until the account list arrives. */
function loadBrowserContext(): ChatContext {
  if (typeof window === "undefined") return emptyContext

  try {
    const scannedProducts = loadScanHistory()
      .slice(0, 5)
      .map((scan) => ({ barcode: scan.barcode, name: scan.name }))
    return { ...emptyContext, scannedProducts }
  } catch {
    return emptyContext
  }
}

export function AssistantView() {
  const [chatContext, setChatContext] = useState<ChatContext>(loadBrowserContext)

  // The assistant can answer about the products in the account's scan history.
  useEffect(() => {
    let active = true

    fetch("/api/scans", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.scans) || data.scans.length === 0) return
        setChatContext((previous) => ({
          ...previous,
          scannedProducts: data.scans.slice(0, 5).map((scan: { barcode: string; name: string }) => ({
            barcode: scan.barcode,
            name: scan.name,
          })),
        }))
      })
      .catch(() => {
        // Keep the browser list.
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-white">
      <div className="flex flex-1 flex-col overflow-hidden">
        <AIChat context={chatContext} />
      </div>
    </div>
  )
}
