import { currentUser } from "@/lib/auth"
import { SignInGate } from "@/components/sign-in-gate"
import { RecentScans } from "@/components/recent-scans"
import SocialProofScanner from "@/components/social-proof-scanner"
import { Scan, Camera, Keyboard } from "lucide-react"

export const dynamic = "force-dynamic"


export default async function ScannerPage() {
  const user = await currentUser()

  if (!user) {
    return (
      <SignInGate
        feature="the barcode scanner"
        description="Sign in to look up a product by barcode. We show the name, brand and price from real product data."
        nextPath="/scanner"
        icon="scan"
        points={[
          "Scan with your phone camera or type the number",
          "See the product name, brand and price",
          "Your scans are saved to your account",
        ]}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 shadow-sm">
            <Scan className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Barcode scanner</h1>
          <p className="mx-auto mt-2 max-w-xl text-gray-600">
            Point your camera at the barcode, or type the number. We look up the details and show you
            what we find.
          </p>
        </header>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Camera className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Scan with the camera</h2>
              <p className="mt-1 text-sm text-gray-600">Hold the barcode inside the box on the screen.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Keyboard className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Type the number</h2>
              <p className="mt-1 text-sm text-gray-600">No camera? Enter the digits under the barcode.</p>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <SocialProofScanner />
          <RecentScans />
        </div>
      </div>
    </div>
  )
}
