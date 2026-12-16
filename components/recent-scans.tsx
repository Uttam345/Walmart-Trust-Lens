"use client"

import { useEffect, useState } from "react"
import { Clock, Package } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { loadScanHistory, SCAN_HISTORY_EVENT, type ScanHistoryEntry } from "@/lib/scan-history"

function timeAgo(timestamp: number): string {
  const seconds = Math.round((Date.now() - timestamp) / 1000)
  if (seconds < 60) return "just now"

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`

  return `${Math.round(hours / 24)} d ago`
}

/** The API returns ISO dates; the browser list keeps milliseconds. */
function fromAccount(scan: { barcode: string; name: string; scannedAt: string }): ScanHistoryEntry {
  return { barcode: scan.barcode, name: scan.name, scannedAt: Date.parse(scan.scannedAt) }
}

export function RecentScans() {
  const [scans, setScans] = useState<ScanHistoryEntry[]>([])
  const [isAccountHistory, setIsAccountHistory] = useState(false)

  useEffect(() => {
    let active = true
    let requestId = 0

    // The browser list changes at once after a scan. The account list is the source
    // of truth when the server answers, so read it again after every scan too.
    const loadAccountHistory = () => {
      const current = ++requestId
      fetch("/api/scans", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return
          const data = await response.json()
          if (!active || current !== requestId) return
          if (Array.isArray(data.scans) && data.scans.length > 0) {
            setScans(data.scans.map(fromAccount))
            setIsAccountHistory(true)
          }
        })
        .catch(() => {
          // Keep the browser list.
        })
    }

    const showBrowserHistory = () => {
      if (active) setScans(loadScanHistory())
    }

    const onHistoryChange = () => {
      showBrowserHistory()
      loadAccountHistory()
    }

    showBrowserHistory()
    loadAccountHistory()

    window.addEventListener(SCAN_HISTORY_EVENT, onHistoryChange)
    window.addEventListener("storage", onHistoryChange)
    return () => {
      active = false
      window.removeEventListener(SCAN_HISTORY_EVENT, onHistoryChange)
      window.removeEventListener("storage", onHistoryChange)
    }
  }, [])

  // Nothing has been scanned yet, so there is nothing to list.
  if (scans.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Clock className="w-5 h-5" />
          <span>Recent scans</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-gray-500 mb-3">
          {isAccountHistory ? "Saved to your account." : "Saved in this browser."}
        </p>
        <div className="space-y-4">
          {scans.map((scan) => (
            <div key={scan.barcode} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50">
              <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center shrink-0">
                <Package className="w-6 h-6 text-gray-400" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900 text-sm truncate">{scan.name}</h4>
                <div className="flex items-center justify-between mt-1 gap-2">
                  <span className="text-xs text-gray-500 font-mono truncate">{scan.barcode}</span>
                  <span className="text-xs text-gray-500 shrink-0">{timeAgo(scan.scannedAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
