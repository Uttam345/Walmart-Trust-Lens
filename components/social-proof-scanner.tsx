"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Camera, Search, X, Loader2, Package, Users, CheckCircle, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addScanHistory } from "@/lib/scan-history"
import type { BrowserMultiFormatReader } from "@zxing/library"

interface ProductData {
  barcode: string
  name: string
  price: string
  image?: string
  brand?: string
  category?: string
  description?: string
  productUrl?: string
  /** Where the details came from: our catalogue, Walmart or the barcode service. */
  source?: string
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : ""
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access was denied. Allow camera access in your browser, or type the barcode below."
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device. Type the barcode below."
  }
  if (name === "NotReadableError") {
    return "The camera is in use by another app. Close that app, or type the barcode below."
  }
  return "The camera could not start. Type the barcode below instead."
}

function sourceLabel(source?: string): string {
  if (source === "walmart") return "Details from Walmart"
  if (source === "barcode-service") return "Details from the barcode service"
  return "Details from our product catalogue"
}

const SocialProofScanner = () => {
  const [scanResult, setScanResult] = useState("")
  const [manualBarcode, setManualBarcode] = useState("")
  const [productData, setProductData] = useState<ProductData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [scannerActive, setScannerActive] = useState(false)
  const [error, setError] = useState("")
  const [brokenImage, setBrokenImage] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  // The decoder calls back on every frame. Only the first read of a barcode counts.
  const handledRef = useRef(false)

  // Lookup product by barcode
  const lookupProduct = useCallback(async (rawBarcode: string) => {
    const barcode = rawBarcode.trim()
    if (!barcode) return

    setScanResult(barcode)
    setProductData(null)
    setError("")
    setIsLoading(true)

    try {
      const response = await fetch(`/api/barcode-lookup?barcode=${encodeURIComponent(barcode)}`, {
        cache: "no-store",
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        setError(
          response.status === 401
            ? "Your session has ended. Sign in again to look up barcodes."
            : data.error ?? "We could not find details for this barcode. Please check the number and try again.",
        )
        return
      }

      if (data.product) {
        setProductData(data.product as ProductData)
      } else {
        setError("We could not find details for this barcode. Please check the number and try again.")
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.")
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Start the camera after the video element is on the page. The reader opens the
  // camera and stops its tracks when it is reset.
  useEffect(() => {
    if (!scannerActive) return

    const video = videoRef.current
    if (!video) return

    let cancelled = false
    let reader: BrowserMultiFormatReader | null = null

    const start = async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/library")
        if (cancelled) return

        reader = new BrowserMultiFormatReader()
        codeReaderRef.current = reader
        await reader.decodeFromVideoDevice(null, video, (result) => {
          if (!result || handledRef.current) return
          handledRef.current = true
          const code = result.getText().trim()
          setScannerActive(false)
          if (code) void lookupProduct(code)
        })
      } catch (cameraError) {
        if (cancelled) return
        console.error("Camera error:", cameraError)
        setError(cameraErrorMessage(cameraError))
        setScannerActive(false)
      }
    }

    void start()

    return () => {
      cancelled = true
      try {
        reader?.reset()
      } catch (resetError) {
        console.error("Error stopping scanner:", resetError)
      }
      if (codeReaderRef.current === reader) codeReaderRef.current = null
      if (video) video.srcObject = null
    }
  }, [scannerActive, lookupProduct])

  const startScanner = () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open the camera here. Type the barcode below instead.")
      return
    }
    handledRef.current = false
    setError("")
    setScannerActive(true)
  }

  const stopScanner = () => {
    setScannerActive(false)
  }

  // Handle manual barcode entry
  const handleManualLookup = () => {
    const barcode = manualBarcode.trim()
    if (!barcode || isLoading) return
    if (scannerActive) setScannerActive(false)
    void lookupProduct(barcode)
  }

  // Save each successful lookup so the "Recent scans" list shows real activity.
  // No rating is stored: the ratings in this app are not real.
  useEffect(() => {
    if (!productData?.name) return
    addScanHistory({ barcode: productData.barcode || scanResult, name: productData.name })
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [productData, scanResult])

  const showImage = Boolean(productData?.image && brokenImage !== productData.image)

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <Users className="w-6 h-6" />
          <h2 className="text-xl font-bold">Product scanner</h2>
        </div>
        <p className="text-blue-100 text-sm text-center">
          Scan a product to look up its details
        </p>
      </div>

      {/* Scanner section */}
      <div className="p-6">
        {!scannerActive ? (
          <div className="text-center">
            <Button
              onClick={startScanner}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg flex items-center justify-center mx-auto space-x-2"
              size="lg"
            >
              <Camera className="w-5 h-5" />
              <span>Start camera</span>
            </Button>
          </div>
        ) : (
          <div className="relative">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-64 object-cover rounded-lg bg-black"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="border-2 border-blue-500 bg-blue-500/20 rounded-lg w-48 h-32 flex items-center justify-center">
                <Package className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <Button
              onClick={stopScanner}
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2"
              aria-label="Stop camera"
            >
              <X className="w-4 h-4" />
            </Button>
            <div className="absolute bottom-2 left-2 right-2 bg-black/50 text-white text-xs p-2 rounded">
              Point camera at product barcode
            </div>
          </div>
        )}
      </div>

      {/* Manual entry section */}
      <div className="px-6 pb-4">
        <form
          className="border-t pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            handleManualLookup()
          }}
        >
          <Label htmlFor="barcode-input" className="mb-2 block text-sm font-medium text-gray-700">
            Or type the barcode number
          </Label>
          <div className="flex space-x-2">
            <Input
              id="barcode-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              placeholder="For example, 049000042566"
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={!manualBarcode.trim() || isLoading}
              variant="outline"
              size="icon"
              aria-label="Look up barcode"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </Button>
          </div>
        </form>
      </div>

      {/* Results section */}
      {scanResult && (
        <div className="px-6 pb-4">
          <Card>
            <CardContent className="p-3">
              <h3 className="text-sm font-medium text-gray-700 mb-1">
                Scanned barcode
              </h3>
              <p className="text-lg font-mono bg-gray-100 p-2 rounded break-all">{scanResult}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="px-6 pb-4" role="status">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin mr-2 w-5 h-5" />
            <span>Looking up product…</span>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="px-6 pb-4">
          <div role="alert" className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded">
            {error}
          </div>
        </div>
      )}

      {/* Product result */}
      {productData && (
        <div ref={resultRef} className="px-6 pb-4">
          <Card className="border-green-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg text-green-800 flex items-center">
                <CheckCircle className="w-5 h-5 mr-2" />
                Product found
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Product image */}
              <div className="w-full h-32 bg-gray-100 rounded-md flex items-center justify-center overflow-hidden">
                {showImage && productData.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={productData.image}
                    alt={productData.name}
                    className="h-full w-full object-contain"
                    onError={() => setBrokenImage(productData.image ?? null)}
                  />
                ) : (
                  <Package className="w-12 h-12 text-gray-400" aria-hidden="true" />
                )}
              </div>

              {/* Product info */}
              <div className="space-y-2">
                <h3 className="font-bold text-lg break-words">{productData.name}</h3>
                <p className="text-2xl font-bold text-green-600">{productData.price}</p>

                {productData.brand && (
                  <p className="text-sm text-gray-600">
                    <span className="font-medium">Brand:</span> {productData.brand}
                  </p>
                )}

                {productData.productUrl && (
                  <a
                    href={productData.productUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
                  >
                    Open the product page
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {/* Barcode info */}
              <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded space-y-1">
                <p className="break-all">
                  <span className="font-medium">Barcode:</span> {productData.barcode}
                </p>
                <p>{sourceLabel(productData.source)}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reset button */}
      {(scanResult || productData || error) && !isLoading && (
        <div className="px-6 pb-6">
          <Button
            onClick={() => {
              setScannerActive(false)
              setScanResult("")
              setManualBarcode("")
              setProductData(null)
              setError("")
            }}
            variant="outline"
            className="w-full"
          >
            Look up another barcode
          </Button>
        </div>
      )}
    </div>
  )
}

export default SocialProofScanner
