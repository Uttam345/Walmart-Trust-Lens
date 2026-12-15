export const SCAN_HISTORY_KEY = "trustlens.scan-history"
export const SCAN_HISTORY_EVENT = "trustlens:scan-history-updated"
export const SCAN_HISTORY_LIMIT = 10

export type ScanHistoryEntry = {
  barcode: string
  name: string
  scannedAt: number
}

function isEntry(value: unknown): value is ScanHistoryEntry {
  const entry = value as ScanHistoryEntry
  return (
    typeof entry?.barcode === "string" &&
    typeof entry?.name === "string" &&
    typeof entry?.scannedAt === "number"
  )
}

/** Reads the scan history saved in this browser. Returns an empty list on any problem. */
export function loadScanHistory(): ScanHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(SCAN_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isEntry) : []
  } catch {
    return []
  }
}

/** Adds one scan to the top of the history, drops older duplicates and keeps the newest 10. */
export function addScanHistory(entry: { barcode: string; name: string }): ScanHistoryEntry[] {
  const next = [
    { ...entry, scannedAt: Date.now() },
    ...loadScanHistory().filter((item) => item.barcode !== entry.barcode),
  ].slice(0, SCAN_HISTORY_LIMIT)

  try {
    window.localStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(SCAN_HISTORY_EVENT))
  } catch {
    // Storage can be full or blocked. The scan result still shows on the page.
  }

  return next
}
