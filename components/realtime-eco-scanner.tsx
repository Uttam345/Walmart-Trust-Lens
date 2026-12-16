"use client"

import React, { useState, useRef, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  TreePine,
  Recycle,
  Gift,
  Trash2,
  AlertTriangle,
  Leaf,
  Zap,
  ThermometerSun,
  CheckCircle,
  Clock,
  Loader2,
} from "lucide-react"

export interface RealTimeEcoResult {
  itemName: string
  category: "donate" | "recycle" | "waste" | "reuse" | "hazardous" | "unknown"
  condition: "excellent" | "good" | "fair" | "poor" | "hazardous" | "unclear"
  confidence: number
  quickAnalysis: string
  sustainabilityScore: number
  carbonImpact: "low" | "medium" | "high" | "unknown"
  quickTips: string[]
  actionRequired?: "immediate" | "plan" | "research" | "none"
}

interface RealtimeEcoScannerProps {
  onResult?: (result: RealTimeEcoResult) => void
  className?: string
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : ""
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access was denied. Allow camera access in your browser and try again."
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device."
  }
  if (name === "NotReadableError") {
    return "The camera is in use by another app. Close that app and try again."
  }
  return "The camera could not start. Try again."
}

export function RealtimeEcoScanner({ onResult, className = "" }: RealtimeEcoScannerProps) {
  const [isScanning, setIsScanning] = useState(false)
  const [currentResult, setCurrentResult] = useState<RealTimeEcoResult | null>(null)
  const [lastScanTime, setLastScanTime] = useState<Date | null>(null)
  const [scanCount, setScanCount] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // Refs keep the 4 second interval from using stale state.
  const processingRef = useRef(false)
  const lastScanAtRef = useRef(0)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  // Start camera
  const startCamera = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser cannot open the camera here.")
      return
    }

    stopCamera()
    setCameraError(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment", // Back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })

      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      videoRef.current.srcObject = stream
      streamRef.current = stream
    } catch (error) {
      console.error("Camera access error:", error)
      setCameraError(cameraErrorMessage(error))
    }
  }, [stopCamera])

  // Capture one frame and analyze it
  const captureAndAnalyze = useCallback(async () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || processingRef.current) return

    const ctx = canvas.getContext("2d")
    if (!ctx || video.videoWidth === 0) return

    // Prevent too frequent API calls
    const now = Date.now()
    if (now - lastScanAtRef.current < 3000) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)
    const imageData = canvas.toDataURL("image/jpeg", 0.5)

    processingRef.current = true
    setIsProcessing(true)
    setScanError(null)

    try {
      const response = await fetch("/api/realtime-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageData, mode: "eco" }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success || !data.result) {
        setScanError(data.error ?? "The image could not be analyzed. Try again.")
        return
      }

      const result = data.result as RealTimeEcoResult
      lastScanAtRef.current = Date.now()
      setCurrentResult(result)
      setLastScanTime(new Date())
      setScanCount((count) => count + 1)
      onResult?.(result)
    } catch (error) {
      console.error("Analysis error:", error)
      setScanError("Could not reach the server. Check your connection and try again.")
    } finally {
      processingRef.current = false
      setIsProcessing(false)
    }
  }, [onResult])

  // Start or stop scanning
  const toggleScanning = useCallback(() => {
    if (isScanning) {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current)
        scanIntervalRef.current = null
      }
      setIsScanning(false)
      return
    }

    setIsScanning(true)
    void captureAndAnalyze()
    scanIntervalRef.current = setInterval(() => {
      void captureAndAnalyze()
    }, 4000)
  }, [isScanning, captureAndAnalyze])

  // Stop scanning when the camera fails.
  useEffect(() => {
    if (!cameraError || !isScanning) return
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current)
      scanIntervalRef.current = null
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsScanning(false)
  }, [cameraError, isScanning])

  // Start the camera on mount and stop it on unmount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void startCamera()
    return () => {
      stopCamera()
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current)
        scanIntervalRef.current = null
      }
    }
  }, [startCamera, stopCamera])

  const handleVideoClick = useCallback(async () => {
    if (!videoRef.current) return
    try {
      await videoRef.current.play()
      setCameraError(null)
    } catch (error) {
      console.error("Manual video play error:", error)
      setCameraError("The video could not start. Try again.")
    }
  }, [])

  const getCategoryInfo = (category: string) => {
    switch (category) {
      case "donate":
        return { icon: Gift, color: "text-green-600", bg: "bg-green-100", label: "Donate" }
      case "recycle":
        return { icon: Recycle, color: "text-blue-600", bg: "bg-blue-100", label: "Recycle" }
      case "reuse":
        return { icon: RotateCcw, color: "text-purple-600", bg: "bg-purple-100", label: "Reuse" }
      case "hazardous":
        return { icon: AlertTriangle, color: "text-red-600", bg: "bg-red-100", label: "Hazardous" }
      case "waste":
        return { icon: Trash2, color: "text-gray-600", bg: "bg-gray-100", label: "General waste" }
      default:
        return { icon: TreePine, color: "text-gray-500", bg: "bg-gray-100", label: "Not sure" }
    }
  }

  const getCarbonImpactInfo = (impact: string) => {
    switch (impact) {
      case "low":
        return { color: "text-green-600", bg: "bg-green-100", label: "Low impact" }
      case "medium":
        return { color: "text-yellow-600", bg: "bg-yellow-100", label: "Medium impact" }
      case "high":
        return { color: "text-red-600", bg: "bg-red-100", label: "High impact" }
      default:
        return { color: "text-gray-600", bg: "bg-gray-100", label: "Not known" }
    }
  }

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* Camera view */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <TreePine className="w-5 h-5 text-green-600" />
              Eco scanner
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                Scans: {scanCount}
              </Badge>
              {isProcessing && <Loader2 className="w-4 h-4 animate-spin text-blue-600" aria-hidden="true" />}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative bg-gray-900 rounded-lg overflow-hidden aspect-video">
            {cameraError ? (
              <div className="absolute inset-0 flex items-center justify-center text-white text-center p-4">
                <div>
                  <Camera className="w-12 h-12 mx-auto mb-3 opacity-50" aria-hidden="true" />
                  <p className="text-sm" role="alert">
                    {cameraError}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => void startCamera()}
                  >
                    Retry camera access
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  onClick={handleVideoClick}
                />

                {isScanning && (
                  <div className="pointer-events-none absolute inset-0 border-4 border-green-500 rounded-lg animate-pulse">
                    <div className="absolute top-2 left-2 bg-green-500 text-white px-2 py-1 rounded text-xs font-medium">
                      Scanning…
                    </div>
                  </div>
                )}

                {lastScanTime && (
                  <div className="absolute bottom-2 left-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs">
                    <Clock className="w-3 h-3 inline mr-1" aria-hidden="true" />
                    {lastScanTime.toLocaleTimeString()}
                  </div>
                )}
              </>
            )}
          </div>

          {scanError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {scanError}
            </p>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
            <Button
              onClick={toggleScanning}
              variant={isScanning ? "destructive" : "default"}
              size="lg"
              disabled={!!cameraError}
              className="flex items-center gap-2"
            >
              {isScanning ? (
                <>
                  <Pause className="w-4 h-4" />
                  Stop scanning
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Start scanning
                </>
              )}
            </Button>

            <Button
              onClick={() => void captureAndAnalyze()}
              variant="outline"
              size="lg"
              disabled={!!cameraError || isProcessing}
            >
              <Camera className="w-4 h-4 mr-2" />
              Single scan
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {currentResult && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Leaf className="w-5 h-5 text-green-600" />
              Analysis results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-lg">{currentResult.itemName}</h3>
                  <p className="text-sm text-gray-600 mt-1">{currentResult.quickAnalysis}</p>
                </div>
                <Badge
                  variant="outline"
                  className={`${getCategoryInfo(currentResult.category).bg} ${getCategoryInfo(currentResult.category).color} border-current shrink-0`}
                >
                  {React.createElement(getCategoryInfo(currentResult.category).icon, { className: "w-3 h-3 mr-1" })}
                  {getCategoryInfo(currentResult.category).label}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-sm text-gray-600 mb-1">Confidence</div>
                  <div className="text-2xl font-bold text-blue-600">
                    {Math.round(currentResult.confidence * 100)}%
                  </div>
                  <Progress value={currentResult.confidence * 100} className="mt-2" />
                </div>

                <div className="text-center">
                  <div className="text-sm text-gray-600 mb-1">Sustainability score</div>
                  <div className="text-2xl font-bold text-green-600">
                    {currentResult.sustainabilityScore}
                  </div>
                  <Progress value={currentResult.sustainabilityScore} className="mt-2" />
                </div>

                <div className="text-center">
                  <div className="text-sm text-gray-600 mb-1">Carbon impact</div>
                  <Badge
                    variant="outline"
                    className={`${getCarbonImpactInfo(currentResult.carbonImpact).bg} ${getCarbonImpactInfo(currentResult.carbonImpact).color} border-current text-sm`}
                  >
                    <ThermometerSun className="w-3 h-3 mr-1" />
                    {getCarbonImpactInfo(currentResult.carbonImpact).label}
                  </Badge>
                </div>
              </div>

              {currentResult.quickTips.length > 0 && (
                <div>
                  <h4 className="font-medium text-sm text-gray-700 mb-2 flex items-center gap-1">
                    <Zap className="w-4 h-4" />
                    Quick tips
                  </h4>
                  <ul className="space-y-1">
                    {currentResult.quickTips.map((tip, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="w-3 h-3 text-green-600 mt-0.5 flex-shrink-0" />
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
                Confidence, score and carbon impact are AI estimates, not measured values.
              </p>

              {currentResult.actionRequired && currentResult.actionRequired !== "none" && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                  <div className="flex items-center gap-2 text-yellow-800">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="font-medium capitalize">
                      {currentResult.actionRequired} action required
                    </span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Hidden canvas for image processing */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  )
}
