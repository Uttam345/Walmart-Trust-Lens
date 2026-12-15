"use client"

import { useState } from "react"
import { Button } from "./ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { Badge } from "./ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Camera, Info, Lightbulb, TreePine } from "lucide-react"
import { RealtimeEcoScanner, type RealTimeEcoResult } from "./realtime-eco-scanner"

const categoryLabels: Record<RealTimeEcoResult["category"], { label: string; className: string }> = {
  recycle: { label: "Recycle", className: "bg-green-100 text-green-800" },
  donate: { label: "Donate", className: "bg-blue-100 text-blue-800" },
  reuse: { label: "Reuse", className: "bg-purple-100 text-purple-800" },
  waste: { label: "General waste", className: "bg-gray-100 text-gray-800" },
  hazardous: { label: "Hazardous", className: "bg-red-100 text-red-800" },
  unknown: { label: "Not sure", className: "bg-yellow-100 text-yellow-800" },
}

export function EcoScanner() {
  const [result, setResult] = useState<RealTimeEcoResult | null>(null)
  const [showScanner, setShowScanner] = useState(false)

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-0 shadow-lg">
        <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white">
          <CardTitle className="flex items-center gap-2 text-xl">
            <Camera className="w-6 h-6" />
            Check an item
          </CardTitle>
          <p className="text-green-50">
            Point your camera at one item. The assistant gives a short tip on reuse or recycling.
          </p>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          <div className="rounded-xl border-2 border-green-200 bg-green-50 p-6 text-center">
            <TreePine className="mx-auto mb-3 h-8 w-8 text-green-600" />
            <p className="text-sm text-gray-700">
              Hold one item in good light and fill the frame with it. Keep the label in view.
            </p>
            <Button
              onClick={() => setShowScanner(true)}
              className="mt-5 w-full bg-green-600 text-white hover:bg-green-700 sm:w-auto"
              size="lg"
            >
              <Camera className="mr-2 h-5 w-5" />
              Open the camera
            </Button>
          </div>

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900">
              <Info className="h-5 w-5 text-blue-600" />
              Tips for a clear photo
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm font-medium text-blue-900">Good light</p>
                <p className="mt-1 text-sm text-blue-800">Avoid glare and dark corners.</p>
              </div>
              <div className="rounded-xl border border-green-100 bg-green-50 p-4">
                <p className="text-sm font-medium text-green-900">Show the label</p>
                <p className="mt-1 text-sm text-green-800">
                  Include symbols, material marks and any damage.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {result && (
        <Card className="border-gray-200">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
              <Lightbulb className="h-5 w-5 text-yellow-600" />
              <span>Latest tip: {result.itemName}</span>
              <Badge className={categoryLabels[result.category].className}>
                {categoryLabels[result.category].label}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-700">{result.quickAnalysis}</p>

            {result.quickTips.length > 0 && (
              <ul className="list-inside list-disc space-y-1 text-sm text-gray-700">
                {result.quickTips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}

            <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
              Score {result.sustainabilityScore}/100 and carbon impact {result.carbonImpact} are AI
              estimates, not measured values. Follow the label and your local disposal rules.
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={showScanner} onOpenChange={setShowScanner}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TreePine className="h-5 w-5 text-green-600" />
              Eco scanner
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4">
            <RealtimeEcoScanner
              onResult={(next) => {
                setResult(next)
                setShowScanner(false)
              }}
              className="min-h-[500px]"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
